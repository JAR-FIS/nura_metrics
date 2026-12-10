import 'dotenv/config';
import crypto from 'crypto';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OPTIONS,
  MASTER_SHEET_TABS,
  SHEET_SCHEMA,
  buildRowByHeaders,
  columnIndexToA1,
  parseSheetString,
  validateTabHeaders,
  type HeaderValidationResult,
  type SheetTabName,
} from '../shared/sheet-schema';
import { loadServerConfig } from '../netlify/functions/_lib/config';
import {
  GoogleSheetsApiClient,
  type BatchUpdateValueEntry,
  type SheetsClientAdapter,
} from '../netlify/functions/_lib/sheets-client';

export interface SetupSheetReport {
  mode: 'setup' | 'validate';
  existingTabs: string[];
  createdTabs: string[];
  missingTabs: string[];
  addedColumnsByTab: Record<string, string[]>;
  headerIssues: Array<{
    tab: SheetTabName;
    duplicateHeaders: string[];
    emptyHeaderIndices: number[];
    unknownHeaders: string[];
    missingColumns: string[];
  }>;
  insertedCategories: number;
  existingCategoriesCount: number;
  insertedOptions: number;
  existingOptionsCount: number;
  ok: boolean;
}

export interface SmokeTestReport {
  ok: boolean;
  readVerified: boolean;
  writeVerified: boolean;
  cleanupVerified: boolean;
  temporaryRowId: string;
}

/**
 * Inspects and (when mode === 'setup') idempotently initializes the Google Sheets schema.
 * - Never clears, reorders, or overwrites existing rows or columns.
 * - Creates missing tabs only.
 * - Safely appends only missing approved columns to the right of existing headers.
 * - Inserts missing default Categories and Options without duplicating existing records.
 * - Never inserts dummy brands, entries, or monthly records.
 */
export async function runSheetSetup(
  client: SheetsClientAdapter,
  options: { validateOnly?: boolean } = {},
): Promise<SetupSheetReport> {
  const validateOnly = Boolean(options.validateOnly);
  const metadata = await client.getSpreadsheetMetadata();
  const existingTabSet = new Set(metadata.sheets.map((s) => s.title));

  const existingTabs: string[] = [];
  const createdTabs: string[] = [];
  const missingTabs: string[] = [];

  for (const tab of MASTER_SHEET_TABS) {
    if (existingTabSet.has(tab)) {
      existingTabs.push(tab);
    } else if (validateOnly) {
      missingTabs.push(tab);
    } else {
      await client.addSheet(tab);
      createdTabs.push(tab);
      existingTabSet.add(tab);
    }
  }

  const tabsToInspect = MASTER_SHEET_TABS.filter((tab) => existingTabSet.has(tab));
  const headerRanges = tabsToInspect.map((tab) => `'${tab}'!1:1`);
  const headerResponses = await client.batchGetValues(headerRanges);

  const addedColumnsByTab: Record<string, string[]> = {};
  const headerIssues: SetupSheetReport['headerIssues'] = [];
  const headerUpdates: BatchUpdateValueEntry[] = [];
  const finalHeadersByTab = new Map<SheetTabName, string[]>();

  tabsToInspect.forEach((tab, idx) => {
    const rawHeaderRow = headerResponses[idx]?.values?.[0] ?? [];
    const validation: HeaderValidationResult = validateTabHeaders(tab, rawHeaderRow);
    const schema = SHEET_SCHEMA[tab];

    const hasBlockingDuplicatesOrGaps =
      validation.duplicateHeaders.length > 0 || validation.emptyHeaderIndices.length > 0;

    if (
      hasBlockingDuplicatesOrGaps ||
      validation.unknownHeaders.length > 0 ||
      (validateOnly && validation.missingColumns.length > 0)
    ) {
      headerIssues.push({
        tab,
        duplicateHeaders: validation.duplicateHeaders,
        emptyHeaderIndices: validation.emptyHeaderIndices,
        unknownHeaders: validation.unknownHeaders,
        missingColumns: validation.missingColumns,
      });
    }

    if (hasBlockingDuplicatesOrGaps) {
      finalHeadersByTab.set(tab, validation.headers);
      return;
    }

    if (validation.headers.length === 0) {
      // Brand-new or completely empty tab -> write full canonical header row
      if (!validateOnly) {
        const endCol = columnIndexToA1(schema.allColumns.length - 1);
        headerUpdates.push({
          range: `'${tab}'!A1:${endCol}1`,
          values: [[...schema.allColumns]],
        });
        addedColumnsByTab[tab] = [...schema.allColumns];
        finalHeadersByTab.set(tab, [...schema.allColumns]);
      } else {
        finalHeadersByTab.set(tab, []);
      }
      return;
    }

    if (!validateOnly && validation.missingColumns.length > 0) {
      // Append ONLY missing approved columns to the right of existing headers (never reorder/overwrite)
      const startIdx = validation.headers.length;
      const startCol = columnIndexToA1(startIdx);
      const endCol = columnIndexToA1(startIdx + validation.missingColumns.length - 1);
      headerUpdates.push({
        range: `'${tab}'!${startCol}1:${endCol}1`,
        values: [[...validation.missingColumns]],
      });
      addedColumnsByTab[tab] = [...validation.missingColumns];
      finalHeadersByTab.set(tab, [...validation.headers, ...validation.missingColumns]);
      return;
    }

    finalHeadersByTab.set(tab, validation.headers);
  });

  if (!validateOnly && headerUpdates.length > 0) {
    await client.batchUpdateValues(headerUpdates);
  }

  // Inspect Categories and Options to preserve existing rows and insert missing defaults only
  let insertedCategories = 0;
  let existingCategoriesCount = 0;
  let insertedOptions = 0;
  let existingOptionsCount = 0;

  if (existingTabSet.has('Categories') && existingTabSet.has('Options')) {
    const [categoriesRes, optionsRes] = await client.batchGetValues([
      `'Categories'!A:Z`,
      `'Options'!A:Z`,
    ]);

    const catHeaders = finalHeadersByTab.get('Categories') ?? (categoriesRes?.values?.[0] ?? []);
    const catValidation = validateTabHeaders('Categories', catHeaders);
    const catRows = (categoriesRes?.values ?? []).slice(1).filter((row) =>
      row.some((c) => parseSheetString(c) !== ''),
    );
    existingCategoriesCount = catRows.length;

    if (!validateOnly && catValidation.isValidForReads) {
      const namaIdx = catValidation.headerIndexMap.get('nama')!;
      const existingNames = new Set(
        catRows.map((row) => parseSheetString(row[namaIdx]).toLowerCase()).filter(Boolean),
      );

      for (const defCat of DEFAULT_CATEGORIES) {
        if (!existingNames.has(defCat.nama.toLowerCase())) {
          const rowValues = buildRowByHeaders(catHeaders, {
            id: crypto.randomUUID(),
            nama: defCat.nama,
            nama_en: defCat.nama_en,
            is_ads: defCat.is_ads,
            urutan: defCat.urutan,
            aktif: defCat.aktif,
          });
          await client.appendRow('Categories', rowValues);
          existingNames.add(defCat.nama.toLowerCase());
          insertedCategories += 1;
        }
      }
    }

    const optHeaders = finalHeadersByTab.get('Options') ?? (optionsRes?.values?.[0] ?? []);
    const optValidation = validateTabHeaders('Options', optHeaders);
    const optRows = (optionsRes?.values ?? []).slice(1).filter((row) =>
      row.some((c) => parseSheetString(c) !== ''),
    );
    existingOptionsCount = optRows.length;

    if (!validateOnly && optValidation.isValidForReads) {
      const jenisIdx = optValidation.headerIndexMap.get('jenis')!;
      const kodeIdx = optValidation.headerIndexMap.get('kode')!;
      const existingKeys = new Set(
        optRows
          .map((row) => {
            const jenis = parseSheetString(row[jenisIdx]).toLowerCase();
            const kode = parseSheetString(row[kodeIdx]).toUpperCase();
            return jenis && kode ? `${jenis}:${kode}` : '';
          })
          .filter(Boolean),
      );

      for (const defOpt of DEFAULT_OPTIONS) {
        const key = `${defOpt.jenis.toLowerCase()}:${defOpt.kode.toUpperCase()}`;
        if (!existingKeys.has(key)) {
          const rowValues = buildRowByHeaders(optHeaders, {
            id: crypto.randomUUID(),
            jenis: defOpt.jenis,
            kode: defOpt.kode,
            label: defOpt.label,
            label_en: defOpt.label_en,
            urutan: defOpt.urutan,
            aktif: defOpt.aktif,
          });
          await client.appendRow('Options', rowValues);
          existingKeys.add(key);
          insertedOptions += 1;
        }
      }
    }
  }

  const hasBlockingHeaderIssues = headerIssues.some(
    (issue) =>
      issue.duplicateHeaders.length > 0 ||
      issue.emptyHeaderIndices.length > 0 ||
      (validateOnly && issue.missingColumns.length > 0),
  );

  const ok = missingTabs.length === 0 && !hasBlockingHeaderIssues;

  return {
    mode: validateOnly ? 'validate' : 'setup',
    existingTabs,
    createdTabs,
    missingTabs,
    addedColumnsByTab,
    headerIssues,
    insertedCategories,
    existingCategoriesCount,
    insertedOptions,
    existingOptionsCount,
    ok,
  };
}

/**
 * Safe, non-destructive read/write smoke test against the Sessions tab.
 * Appends a single temporary row, verifies it reads back accurately, and removes ONLY that row.
 */
export async function runSafeReadWriteSmokeTest(
  client: SheetsClientAdapter,
): Promise<SmokeTestReport> {
  const metadata = await client.getSpreadsheetMetadata();
  const sessionsMeta = metadata.sheets.find((s) => s.title === 'Sessions');
  if (!sessionsMeta) {
    throw new Error('Sessions tab is missing. Run `npm run sheets:setup` before running smoke test.');
  }

  const [initialRes] = await client.batchGetValues([`'Sessions'!A:Z`]);
  const headers = initialRes?.values?.[0] ?? [];
  const validation = validateTabHeaders('Sessions', headers);
  if (!validation.isValidForReads) {
    throw new Error('Sessions tab headers are invalid. Run `npm run sheets:setup` first.');
  }

  const temporaryRowId = `smoke-test-${crypto.randomUUID()}`;
  const nowIso = new Date().toISOString();
  const testRow = buildRowByHeaders(validation.headers, {
    id: temporaryRowId,
    user_id: 'smoke-test-probe',
    dibuat_pada: nowIso,
    berakhir_pada: nowIso,
    dicabut_pada: nowIso,
  });

  let writeVerified = false;
  let readVerified = false;
  let cleanupVerified = false;

  try {
    await client.appendRow('Sessions', testRow);
    writeVerified = true;

    const [afterWriteRes] = await client.batchGetValues([`'Sessions'!A:Z`]);
    const rowsAfterWrite = afterWriteRes?.values ?? [];
    const idIdx = validation.headerIndexMap.get('id')!;
    const foundRowIndex = rowsAfterWrite.findIndex(
      (row, idx) => idx > 0 && parseSheetString(row[idIdx]) === temporaryRowId,
    );
    if (foundRowIndex > 0) {
      readVerified = true;
    }
  } finally {
    const [cleanupScanRes] = await client.batchGetValues([`'Sessions'!A:Z`]);
    const scanRows = cleanupScanRes?.values ?? [];
    const idIdx = validation.headerIndexMap.get('id')!;
    // Delete from bottom to top in case of any unexpected match
    for (let i = scanRows.length - 1; i >= 1; i -= 1) {
      if (parseSheetString(scanRows[i]?.[idIdx]) === temporaryRowId) {
        await client.deleteRows(sessionsMeta.sheetId, i, i + 1);
      }
    }

    const [verifyCleanRes] = await client.batchGetValues([`'Sessions'!A:Z`]);
    const remaining = (verifyCleanRes?.values ?? []).slice(1).some(
      (row) => parseSheetString(row[idIdx]) === temporaryRowId,
    );
    cleanupVerified = !remaining;
  }

  return {
    ok: writeVerified && readVerified && cleanupVerified,
    readVerified,
    writeVerified,
    cleanupVerified,
    temporaryRowId,
  };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const validateOnly = args.has('--validate');
  const smokeTest = args.has('--smoke-test');

  const config = loadServerConfig(process.env);
  if (
    !config.googleServiceAccountEmail ||
    !config.googlePrivateKey ||
    !config.spreadsheetId
  ) {
    console.error(
      '[Nura Metrics] Missing required Google Sheets environment variables (GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, SPREADSHEET_ID).',
    );
    process.exit(1);
  }

  const client = GoogleSheetsApiClient.fromConfig(config);

  if (smokeTest) {
    const smoke = await runSafeReadWriteSmokeTest(client);
    console.log(JSON.stringify(smoke, null, 2));
    process.exit(smoke.ok ? 0 : 1);
  }

  const report = await runSheetSetup(client, { validateOnly });
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) {
    process.exit(1);
  }
}

if (process.argv[1]?.endsWith('setup-sheet.ts')) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unexpected setup failure.';
    console.error('[Nura Metrics] Spreadsheet setup failed:', message);
    process.exit(1);
  });
}
