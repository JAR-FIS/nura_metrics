import 'dotenv/config';
import crypto from 'crypto';
import readline from 'readline';
import {
  BCRYPT_MAX_UTF8_BYTES,
  getUtf8ByteLength,
  normalizeUsername,
} from '../shared/schemas';
import {
  buildRowByHeaders,
  parseSheetString,
  validateTabHeaders,
} from '../shared/sheet-schema';
import type { UserRole } from '../shared/types';
import { DEFAULT_BCRYPT_COST, hashPassword } from '../netlify/functions/_lib/auth';
import { loadServerConfig } from '../netlify/functions/_lib/config';
import {
  GoogleSheetsApiClient,
  type SheetsClientAdapter,
} from '../netlify/functions/_lib/sheets-client';

export interface SeedAccountSpec {
  username: string;
  nama: string;
  role: UserRole;
  envPasswordKey: string;
}

export const INITIAL_SEED_ACCOUNTS: readonly SeedAccountSpec[] = [
  {
    username: 'superadmin',
    nama: 'Super Admin',
    role: 'superadmin',
    envPasswordKey: 'SEED_SUPERADMIN_PASSWORD',
  },
  {
    username: 'tim_dm_1',
    nama: 'Anggota Tim 1',
    role: 'user',
    envPasswordKey: 'SEED_TIM_DM_1_PASSWORD',
  },
] as const;

export interface SeedAccountsResult {
  created: Array<{ username: string; role: UserRole; hashDurationMs: number }>;
  skippedExisting: Array<{ username: string; role: UserRole }>;
  warnings: string[];
}

export function validateSeedPassword(username: string, password: string): {
  valid: boolean;
  error?: string;
  warning?: string;
} {
  if (!password || password.length < 10) {
    return {
      valid: false,
      error: `Password for ${username} must be at least 10 characters.`,
    };
  }
  if (getUtf8ByteLength(password) > BCRYPT_MAX_UTF8_BYTES) {
    return {
      valid: false,
      error: `Password for ${username} exceeds the bcrypt 72-byte UTF-8 limit.`,
    };
  }
  if (password.length < 12) {
    return {
      valid: true,
      warning: `Password for ${username} meets the 10-character minimum, though 12+ characters is recommended.`,
    };
  }
  return { valid: true };
}

/**
 * Idempotently seeds initial Nura Metrics accounts into the Users tab.
 * - Never resets passwords or changes roles for accounts that already exist.
 * - Hashes supplied temporary passwords with bcryptjs (default cost 12).
 * - Never stores, returns, or logs plaintext passwords or password hashes.
 */
export async function seedInitialAccounts(
  client: SheetsClientAdapter,
  passwordsByUsername: Record<string, string>,
  options: { bcryptCost?: number; now?: Date } = {},
): Promise<SeedAccountsResult> {
  const bcryptCost = options.bcryptCost ?? DEFAULT_BCRYPT_COST;
  const nowIso = (options.now ?? new Date()).toISOString();

  const [usersRes] = await client.batchGetValues([`'Users'!A:Z`]);
  const rawRows = usersRes?.values ?? [];
  const headerRow = rawRows[0] ?? [];
  const validation = validateTabHeaders('Users', headerRow);
  if (!validation.isValidForReads) {
    throw new Error('Users tab headers are missing or invalid. Run `npm run sheets:setup` first.');
  }

  const usernameIdx = validation.headerIndexMap.get('username')!;
  const existingUsernames = new Set(
    rawRows
      .slice(1)
      .map((row) => normalizeUsername(parseSheetString(row[usernameIdx])))
      .filter(Boolean),
  );

  const created: SeedAccountsResult['created'] = [];
  const skippedExisting: SeedAccountsResult['skippedExisting'] = [];
  const warnings: string[] = [];

  for (const spec of INITIAL_SEED_ACCOUNTS) {
    const normalized = normalizeUsername(spec.username);
    if (existingUsernames.has(normalized)) {
      skippedExisting.push({ username: normalized, role: spec.role });
      continue;
    }

    const suppliedPassword = passwordsByUsername[normalized] ?? '';
    const check = validateSeedPassword(normalized, suppliedPassword);
    if (!check.valid) {
      throw new Error(check.error);
    }
    if (check.warning) {
      warnings.push(check.warning);
    }

    const startMs = Date.now();
    const passwordHash = await hashPassword(suppliedPassword, bcryptCost);
    const hashDurationMs = Date.now() - startMs;

    const row = buildRowByHeaders(validation.headers, {
      id: crypto.randomUUID(),
      username: normalized,
      nama: spec.nama,
      password_hash: passwordHash,
      role: spec.role,
      aktif: true,
      wajib_ganti_password: true,
      gagal_login: 0,
      terkunci_sampai: '',
      login_terakhir: '',
      dibuat_pada: nowIso,
      dibuat_oleh: 'seed-script',
    });

    await client.appendRow('Users', row);
    existingUsernames.add(normalized);
    created.push({ username: normalized, role: spec.role, hashDurationMs });
  }

  return { created, skippedExisting, warnings };
}

/**
 * Prompts for a password on an interactive TTY without echoing characters.
 */
async function promptHiddenPassword(promptLabel: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    if (!stdin.isTTY) {
      reject(new Error('Interactive TTY is not available.'));
      return;
    }

    stdout.write(promptLabel);
    const rl = readline.createInterface({ input: stdin, output: stdout, terminal: true });
    let buffer = '';

    const onData = (chunk: Buffer) => {
      const char = chunk.toString('utf8');
      if (char === '\r' || char === '\n' || char === '\u0004') {
        stdin.setRawMode(false);
        stdin.removeListener('data', onData);
        rl.close();
        stdout.write('\n');
        resolve(buffer);
        return;
      }
      if (char === '\u0003') {
        stdin.setRawMode(false);
        stdin.removeListener('data', onData);
        rl.close();
        stdout.write('\n');
        reject(new Error('Seeding cancelled by user.'));
        return;
      }
      if (char === '\u007f' || char === '\b') {
        if (buffer.length > 0) {
          buffer = buffer.slice(0, -1);
        }
        return;
      }
      buffer += char;
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function main() {
  const config = loadServerConfig(process.env);
  if (
    !config.googleServiceAccountEmail ||
    !config.googlePrivateKey ||
    !config.spreadsheetId
  ) {
    console.error(
      '[Nura Metrics] Missing Google Sheets credentials in environment (GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, SPREADSHEET_ID).',
    );
    process.exit(1);
  }

  const client = GoogleSheetsApiClient.fromConfig(config);

  // Check which accounts still need seeding before asking for passwords
  const [usersRes] = await client.batchGetValues([`'Users'!A:Z`]);
  const rawRows = usersRes?.values ?? [];
  const validation = validateTabHeaders('Users', rawRows[0] ?? []);
  if (!validation.isValidForReads) {
    console.error('[Nura Metrics] Users tab schema invalid. Run `npm run sheets:setup` first.');
    process.exit(1);
  }

  const usernameIdx = validation.headerIndexMap.get('username')!;
  const existingUsernames = new Set(
    rawRows
      .slice(1)
      .map((row) => normalizeUsername(parseSheetString(row[usernameIdx])))
      .filter(Boolean),
  );

  const passwords: Record<string, string> = {};
  for (const spec of INITIAL_SEED_ACCOUNTS) {
    if (existingUsernames.has(spec.username)) {
      continue;
    }

    const fromEnv = process.env[spec.envPasswordKey];
    if (fromEnv && fromEnv.length > 0) {
      passwords[spec.username] = fromEnv;
      continue;
    }

    if (!process.stdin.isTTY) {
      console.error(
        `[Nura Metrics] Cannot prompt for password in non-interactive shell. Provide temporary environment variables (${INITIAL_SEED_ACCOUNTS.map((a) => a.envPasswordKey).join(', ')}) or run \`npm run seed:accounts\` in a local interactive terminal.`,
      );
      process.exit(1);
    }

    const pw = await promptHiddenPassword(
      `Temporary password for ${spec.username} (${spec.role}, min 10 chars, 12+ recommended): `,
    );
    const confirm = await promptHiddenPassword(`Confirm temporary password for ${spec.username}: `);
    if (pw !== confirm) {
      console.error(`[Nura Metrics] Password confirmation did not match for ${spec.username}.`);
      process.exit(1);
    }
    passwords[spec.username] = pw;
  }

  const result = await seedInitialAccounts(client, passwords);
  console.log(
    JSON.stringify(
      {
        created: result.created.map((c) => ({
          username: c.username,
          role: c.role,
          wajib_ganti_password: true,
          aktif: true,
          bcryptCost: DEFAULT_BCRYPT_COST,
          hashDurationMs: c.hashDurationMs,
        })),
        skippedExisting: result.skippedExisting,
        warnings: result.warnings,
      },
      null,
      2,
    ),
  );
}

if (process.argv[1]?.endsWith('seed-superadmin.ts')) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unexpected seeding error.';
    console.error('[Nura Metrics] Account seeding failed:', message);
    process.exit(1);
  });
}
