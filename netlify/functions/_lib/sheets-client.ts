import { sheets as createSheetsClient, type sheets_v4 } from '@googleapis/sheets';
import { JWT } from 'google-auth-library';
import type { ServerConfig } from './config';

export interface SheetMetadataItem {
  sheetId: number;
  title: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  sheets: SheetMetadataItem[];
}

export interface BatchGetRangeResult {
  range: string;
  values: string[][];
}

export interface BatchUpdateValueEntry {
  range: string;
  values: Array<Array<string | number>>;
}

/**
 * Storage transport abstraction over Google Sheets API v4.
 * Enables deterministic unit testing with an in-memory adapter while production
 * uses the official @googleapis/sheets + google-auth-library service account client.
 */
export interface SheetsClientAdapter {
  getSpreadsheetMetadata(): Promise<SpreadsheetMetadata>;
  batchGetValues(ranges: string[]): Promise<BatchGetRangeResult[]>;
  appendRow(tabName: string, values: Array<string | number>): Promise<{ updatedRange?: string }>;
  appendRows?(
    tabName: string,
    rows: Array<Array<string | number>>,
  ): Promise<{ updatedRange?: string }>;
  batchUpdateValues(data: BatchUpdateValueEntry[]): Promise<void>;
  clearRanges?(ranges: string[]): Promise<void>;
  addSheet(title: string): Promise<SheetMetadataItem>;
  deleteRows(sheetId: number, startIndex: number, endIndex: number): Promise<void>;
}

export class SheetsServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 503, code = 'SHEETS_UNAVAILABLE') {
    super(message);
    this.name = 'SheetsServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const TRANSIENT_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);
const TRANSIENT_NETWORK_CODES = new Set(['ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'ENOTFOUND', 'EPIPE']);

function extractStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const errObj = error as {
    code?: unknown;
    status?: unknown;
    response?: { status?: unknown };
  };
  if (typeof errObj.response?.status === 'number') return errObj.response.status;
  if (typeof errObj.status === 'number') return errObj.status;
  if (typeof errObj.code === 'number') return errObj.code;
  return undefined;
}

function isTransientError(error: unknown): boolean {
  const status = extractStatusCode(error);
  if (status && TRANSIENT_HTTP_STATUSES.has(status)) {
    return true;
  }
  if (error && typeof error === 'object') {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && TRANSIENT_NETWORK_CODES.has(code)) {
      return true;
    }
  }
  return false;
}

function sanitizeSheetsError(error: unknown): SheetsServiceError {
  if (error instanceof SheetsServiceError) {
    return error;
  }
  const status = extractStatusCode(error);
  if (status === 401 || status === 403) {
    return new SheetsServiceError(
      'Unable to authorize access to the configured Google Sheets database.',
      503,
      'SHEETS_AUTH_ERROR',
    );
  }
  if (status === 404) {
    return new SheetsServiceError(
      'Configured Google Sheets database could not be found.',
      503,
      'SHEETS_NOT_FOUND',
    );
  }
  if (status === 429) {
    return new SheetsServiceError(
      'Google Sheets API rate limit exceeded. Please try again shortly.',
      503,
      'SHEETS_RATE_LIMITED',
    );
  }
  return new SheetsServiceError(
    'Database service is temporarily unavailable.',
    503,
    'SHEETS_UNAVAILABLE',
  );
}

async function withBoundedRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 3,
  baseDelayMs = 200,
): Promise<T> {
  let attempt = 0;
  let lastError: unknown;

  while (attempt <= maxRetries) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= maxRetries || !isTransientError(error)) {
        throw sanitizeSheetsError(error);
      }
      const jitter = Math.floor(Math.random() * 80);
      const delay = baseDelayMs * Math.pow(2, attempt) + jitter;
      await new Promise((resolve) => setTimeout(resolve, delay));
      attempt += 1;
    }
  }

  throw sanitizeSheetsError(lastError);
}

/**
 * Official Google Sheets API v4 client authenticated via server-side Service Account JWT.
 * Uses RAW value input option for all writes to prevent unintended Sheets auto-formatting.
 */
export class GoogleSheetsApiClient implements SheetsClientAdapter {
  private readonly spreadsheetId: string;
  private readonly api: sheets_v4.Sheets;

  constructor(params: {
    serviceAccountEmail: string;
    privateKey: string;
    spreadsheetId: string;
  }) {
    if (!params.serviceAccountEmail || !params.privateKey || !params.spreadsheetId) {
      throw new SheetsServiceError(
        'Google Sheets service account configuration is incomplete.',
        503,
        'SHEETS_NOT_CONFIGURED',
      );
    }

    this.spreadsheetId = params.spreadsheetId;
    const auth = new JWT({
      email: params.serviceAccountEmail,
      key: params.privateKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    this.api = createSheetsClient({ version: 'v4', auth });
  }

  static fromConfig(config: ServerConfig): GoogleSheetsApiClient {
    return new GoogleSheetsApiClient({
      serviceAccountEmail: config.googleServiceAccountEmail,
      privateKey: config.googlePrivateKey,
      spreadsheetId: config.spreadsheetId,
    });
  }

  async getSpreadsheetMetadata(): Promise<SpreadsheetMetadata> {
    return withBoundedRetry(async () => {
      const response = await this.api.spreadsheets.get({
        spreadsheetId: this.spreadsheetId,
        fields: 'spreadsheetId,sheets(properties(sheetId,title))',
      });

      const rawSheets = response.data.sheets ?? [];
      return {
        spreadsheetId: response.data.spreadsheetId ?? this.spreadsheetId,
        sheets: rawSheets
          .filter((s) => s.properties?.title && typeof s.properties.sheetId === 'number')
          .map((s) => ({
            sheetId: s.properties!.sheetId!,
            title: s.properties!.title!,
          })),
      };
    });
  }

  async batchGetValues(ranges: string[]): Promise<BatchGetRangeResult[]> {
    if (ranges.length === 0) return [];
    return withBoundedRetry(async () => {
      const response = await this.api.spreadsheets.values.batchGet({
        spreadsheetId: this.spreadsheetId,
        ranges,
        valueRenderOption: 'UNFORMATTED_VALUE',
      });

      const valueRanges = response.data.valueRanges ?? [];
      return valueRanges.map((vr, idx) => ({
        range: vr.range ?? ranges[idx] ?? '',
        values: (vr.values ?? []).map((row) =>
          row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))),
        ),
      }));
    });
  }

  async appendRow(
    tabName: string,
    values: Array<string | number>,
  ): Promise<{ updatedRange?: string }> {
    return this.appendRows(tabName, [values]);
  }

  async appendRows(
    tabName: string,
    rows: Array<Array<string | number>>,
  ): Promise<{ updatedRange?: string }> {
    if (rows.length === 0) return {};
    return withBoundedRetry(async () => {
      const response = await this.api.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: `'${tabName}'!A1`,
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: {
          values: rows,
        },
      });
      return {
        updatedRange: response.data.updates?.updatedRange ?? undefined,
      };
    });
  }

  async batchUpdateValues(data: BatchUpdateValueEntry[]): Promise<void> {
    if (data.length === 0) return;
    await withBoundedRetry(async () => {
      await this.api.spreadsheets.values.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          valueInputOption: 'RAW',
          data,
        },
      });
    });
  }

  async clearRanges(ranges: string[]): Promise<void> {
    if (ranges.length === 0) return;
    await withBoundedRetry(async () => {
      await this.api.spreadsheets.values.batchClear({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          ranges,
        },
      });
    });
  }

  async addSheet(title: string): Promise<SheetMetadataItem> {
    return withBoundedRetry(async () => {
      const response = await this.api.spreadsheets.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          requests: [
            {
              addSheet: {
                properties: {
                  title,
                },
              },
            },
          ],
        },
      });

      const added = response.data.replies?.[0]?.addSheet?.properties;
      if (!added?.title || typeof added.sheetId !== 'number') {
        throw new SheetsServiceError('Failed to create spreadsheet tab.', 503, 'SHEETS_CREATE_FAILED');
      }
      return {
        sheetId: added.sheetId,
        title: added.title,
      };
    });
  }

  async deleteRows(sheetId: number, startIndex: number, endIndex: number): Promise<void> {
    await withBoundedRetry(async () => {
      await this.api.spreadsheets.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          requests: [
            {
              deleteDimension: {
                range: {
                  sheetId,
                  dimension: 'ROWS',
                  startIndex,
                  endIndex,
                },
              },
            },
          ],
        },
      });
    });
  }
}
