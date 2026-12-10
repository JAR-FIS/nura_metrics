import crypto from 'crypto';
import type { DataSourceMode } from '../../../shared/types';

/**
 * Server-side environment configuration and fail-closed production guards.
 * Sensitive credentials are read exclusively on the server via process.env.
 */

export const REQUIRED_PRODUCTION_ENV_VARS = [
  'GOOGLE_SERVICE_ACCOUNT_EMAIL',
  'GOOGLE_PRIVATE_KEY',
  'SPREADSHEET_ID',
  'JWT_SECRET',
  'APP_ORIGIN',
] as const;

export type RequiredEnvVarName = (typeof REQUIRED_PRODUCTION_ENV_VARS)[number];

export interface ServerConfig {
  googleServiceAccountEmail: string;
  googlePrivateKey: string;
  spreadsheetId: string;
  jwtSecret: string;
  appOrigin: string;
  isProduction: boolean;
  isConfigured: boolean;
  isDevelopmentPreviewAllowed: boolean;
  dataSource: DataSourceMode;
  missingOrInvalidVars: RequiredEnvVarName[];
}

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return (
    trimmed.includes('REPLACE_WITH_') ||
    trimmed.includes('your-project.iam.gserviceaccount.com') ||
    trimmed === 'changeme'
  );
}

/**
 * Normalizes escaped newline sequences (\n, \\n, \r\n), optional surrounding quotes,
 * Base64-encoded PEM strings, raw PKCS#8 Base64 key bodies, or service-account JSON payloads.
 */
export function normalizePrivateKey(rawKey: string | undefined): string {
  if (!rawKey) return '';
  let key = rawKey.trim();

  // Handle full service-account JSON accidentally pasted into GOOGLE_PRIVATE_KEY
  if (key.startsWith('{') && key.endsWith('}')) {
    try {
      const parsed = JSON.parse(key) as { private_key?: unknown };
      if (typeof parsed.private_key === 'string') {
        key = parsed.private_key.trim();
      }
    } catch {
      // Fall through to standard normalization
    }
  }

  // Strip optional surrounding quotes (and trailing comma if copied from JSON)
  if (key.endsWith('",') && key.startsWith('"')) {
    key = key.slice(1, -2);
  } else if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }

  // Normalize single- or double-escaped newline sequences
  key = key
    .replace(/\\\\r\\\\n/g, '\n')
    .replace(/\\\\n/g, '\n')
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .trim();

  // Support Base64-encoded PEM keys OR raw PKCS#8 Base64 key bodies (without PEM headers)
  if (!key.includes('-----BEGIN') && /^[A-Za-z0-9+/=\s]+$/.test(key) && key.length >= 100) {
    const compactBase64 = key.replace(/\s+/g, '');
    try {
      const decoded = Buffer.from(compactBase64, 'base64').toString('utf8').trim();
      if (decoded.includes('-----BEGIN') && decoded.includes('PRIVATE KEY-----')) {
        return decoded.replace(/\r\n/g, '\n').trim();
      }
    } catch {
      // Continue to PKCS#8 DER check
    }

    // Wrap raw PKCS#8 Base64 body into PEM and verify using Node crypto
    const wrappedLines = compactBase64.match(/.{1,64}/g)?.join('\n') ?? compactBase64;
    const candidatePem = `-----BEGIN PRIVATE KEY-----\n${wrappedLines}\n-----END PRIVATE KEY-----`;
    try {
      crypto.createPrivateKey(candidatePem);
      return candidatePem;
    } catch {
      // Also try RSA PRIVATE KEY header
      const candidateRsaPem = `-----BEGIN RSA PRIVATE KEY-----\n${wrappedLines}\n-----END RSA PRIVATE KEY-----`;
      try {
        crypto.createPrivateKey(candidateRsaPem);
        return candidateRsaPem;
      } catch {
        // Keep original value
      }
    }
  }

  return key;
}

export function isValidPrivateKey(normalizedKey: string): boolean {
  if (!normalizedKey || isPlaceholderValue(normalizedKey)) return false;
  return (
    normalizedKey.includes('-----BEGIN') &&
    normalizedKey.includes('PRIVATE KEY-----') &&
    normalizedKey.includes('-----END')
  );
}

export function isValidServiceAccountEmail(email: string): boolean {
  if (!email || isPlaceholderValue(email)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidSpreadsheetId(id: string): boolean {
  if (!id || isPlaceholderValue(id)) return false;
  return /^[a-zA-Z0-9-_]{10,}$/.test(id);
}

/**
 * Enforces minimum length and character diversity for HS256 JWT signing secret.
 */
export function isHighEntropyJwtSecret(secret: string): boolean {
  if (!secret || isPlaceholderValue(secret)) return false;
  if (secret.length < 32) return false;
  const uniqueChars = new Set(secret).size;
  return uniqueChars >= 10;
}

/**
 * Normalizes and validates APP_ORIGIN. Never accepts wildcards or invalid URLs.
 */
export function normalizeOrigin(rawOrigin: string | undefined): string {
  if (!rawOrigin || isPlaceholderValue(rawOrigin)) return '';
  const trimmed = rawOrigin.trim();
  if (trimmed === '*') return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

/**
 * Determines whether the server is running in a production runtime.
 * Covers NODE_ENV=production and Netlify production/deploy-preview contexts.
 */
export function isProductionRuntime(env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV === 'production') {
    return true;
  }
  if (env.CONTEXT === 'production') {
    return true;
  }
  if (env.NETLIFY === 'true' && env.NETLIFY_DEV !== 'true') {
    return true;
  }
  return false;
}

export function loadServerConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const isProduction = isProductionRuntime(env);

  const googleServiceAccountEmail = env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() ?? '';
  const googlePrivateKey = normalizePrivateKey(env.GOOGLE_PRIVATE_KEY);
  const spreadsheetId = env.SPREADSHEET_ID?.trim() ?? '';
  const jwtSecret = env.JWT_SECRET?.trim() ?? '';
  const appOrigin = normalizeOrigin(env.APP_ORIGIN);

  const missingOrInvalidVars: RequiredEnvVarName[] = [];
  if (!isValidServiceAccountEmail(googleServiceAccountEmail)) {
    missingOrInvalidVars.push('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  }
  if (!isValidPrivateKey(googlePrivateKey)) {
    missingOrInvalidVars.push('GOOGLE_PRIVATE_KEY');
  }
  if (!isValidSpreadsheetId(spreadsheetId)) {
    missingOrInvalidVars.push('SPREADSHEET_ID');
  }
  if (!isHighEntropyJwtSecret(jwtSecret)) {
    missingOrInvalidVars.push('JWT_SECRET');
  }
  if (!appOrigin || (isProduction && !appOrigin.startsWith('https://'))) {
    missingOrInvalidVars.push('APP_ORIGIN');
  }

  const isConfigured = missingOrInvalidVars.length === 0;

  // Explicit runtime separation between live Google Sheets mode and development fixtures:
  // - Production ALWAYS requires live Google Sheets mode and fails closed if unconfigured.
  // - Non-production uses live Google Sheets mode whenever credentials are configured,
  //   OR whenever NURA_DATA_MODE=google_sheets is explicitly requested.
  // - Development fixtures are ONLY available in non-production when live credentials are absent
  //   (or NURA_DATA_MODE=fixtures is explicitly set in non-production).
  const explicitMode = env.NURA_DATA_MODE?.trim().toLowerCase();
  const isDevelopmentPreviewAllowed =
    !isProduction &&
    (explicitMode === 'fixtures' || (!isConfigured && explicitMode !== 'google_sheets'));

  const dataSource: DataSourceMode = isDevelopmentPreviewAllowed
    ? 'development_fixtures'
    : 'google_sheets';

  return {
    googleServiceAccountEmail,
    googlePrivateKey,
    spreadsheetId,
    jwtSecret,
    appOrigin,
    isProduction,
    isConfigured,
    isDevelopmentPreviewAllowed,
    dataSource,
    missingOrInvalidVars,
  };
}
