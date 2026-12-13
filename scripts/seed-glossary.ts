import 'dotenv/config';
import crypto from 'crypto';
import { CANONICAL_GLOSSARY_TERMS } from '../shared/glossary-seed';
import {
  buildRowByHeaders,
  parseSheetString,
  validateTabHeaders,
} from '../shared/sheet-schema';
import { loadServerConfig } from '../netlify/functions/_lib/config';
import {
  GoogleSheetsApiClient,
  type SheetsClientAdapter,
} from '../netlify/functions/_lib/sheets-client';

export interface SeedGlossaryReport {
  ok: boolean;
  totalCanonicalTerms: number;
  insertedCount: number;
  skippedExistingCount: number;
  insertedSlugs: string[];
  skippedSlugs: string[];
}

/**
 * Idempotently seeds the 18 canonical bilingual Nura Metrics glossary terms into the Glossary tab.
 * - Never overwrites or modifies existing rows whose slug is already present.
 * - Uses RAW writes via appendRows/appendRow.
 */
export async function seedGlossaryTerms(
  client: SheetsClientAdapter,
): Promise<SeedGlossaryReport> {
  const [glossaryRes] = await client.batchGetValues([`'Glossary'!A:Z`]);
  const rawRows = glossaryRes?.values ?? [];
  const headerRow = rawRows[0] ?? [];
  const validation = validateTabHeaders('Glossary', headerRow);

  if (!validation.isValidForReads) {
    throw new Error(
      'Glossary tab headers are missing or invalid. Run `npm run sheets:setup` before seeding glossary terms.',
    );
  }

  const slugIdx = validation.headerIndexMap.get('slug')!;
  const existingSlugs = new Set<string>();
  for (let i = 1; i < rawRows.length; i += 1) {
    const slug = parseSheetString(rawRows[i]?.[slugIdx]).toLowerCase();
    if (slug) {
      existingSlugs.add(slug);
    }
  }

  const rowsToAppend: Array<Array<string | number>> = [];
  const insertedSlugs: string[] = [];
  const skippedSlugs: string[] = [];

  for (const term of CANONICAL_GLOSSARY_TERMS) {
    const key = term.slug.toLowerCase();
    if (existingSlugs.has(key)) {
      skippedSlugs.push(term.slug);
      continue;
    }

    rowsToAppend.push(
      buildRowByHeaders(validation.headers, {
        id: crypto.randomUUID(),
        slug: term.slug,
        istilah: term.istilah,
        ringkasan: term.ringkasan,
        definisi: term.definisi,
        rumus: term.rumus,
        contoh: term.contoh,
        cara_membaca: term.cara_membaca,
        urutan: term.urutan,
        tampil_publik: term.tampil_publik,
        aktif: term.aktif,
        istilah_en: term.istilah_en,
        ringkasan_en: term.ringkasan_en,
        definisi_en: term.definisi_en,
        rumus_en: term.rumus_en,
        contoh_en: term.contoh_en,
        cara_membaca_en: term.cara_membaca_en,
      }),
    );
    insertedSlugs.push(term.slug);
    existingSlugs.add(key);
  }

  if (rowsToAppend.length > 0) {
    if (client.appendRows) {
      await client.appendRows('Glossary', rowsToAppend);
    } else {
      for (const row of rowsToAppend) {
        await client.appendRow('Glossary', row);
      }
    }
  }

  return {
    ok: true,
    totalCanonicalTerms: CANONICAL_GLOSSARY_TERMS.length,
    insertedCount: insertedSlugs.length,
    skippedExistingCount: skippedSlugs.length,
    insertedSlugs,
    skippedSlugs,
  };
}

async function main() {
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
  const report = await seedGlossaryTerms(client);
  console.log(JSON.stringify(report, null, 2));
}

if (process.argv[1]?.endsWith('seed-glossary.ts')) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unexpected glossary seed failure.';
    console.error('[Nura Metrics] Glossary seeding failed:', message);
    process.exit(1);
  });
}
