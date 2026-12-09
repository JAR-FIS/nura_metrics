/**
 * Phase 01A scaffold: Google Sheets Master Spreadsheet initializer.
 * Live Google Sheets API v4 provisioning (tabs: Users, Brands, Categories,
 * Options, Entries, EntryCosts, Monthly, Glossary) will be implemented in Phase 01B/02.
 */

export const MASTER_SHEET_TABS = [
  'Users',
  'Brands',
  'Categories',
  'Options',
  'Entries',
  'EntryCosts',
  'Monthly',
  'Glossary',
] as const;

if (process.argv[1]?.endsWith('setup-sheet.ts')) {
  console.log(
    '[Nura Metrics] setup-sheet scaffold ready. Live Google Sheets API v4 initialization is scheduled for Phase 01B/02.',
  );
  console.log('Planned tabs:', MASTER_SHEET_TABS.join(', '));
}
