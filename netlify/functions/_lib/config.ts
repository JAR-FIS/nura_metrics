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
  const googlePrivateKey = env.GOOGLE_PRIVATE_KEY?.trim() ?? '';
  const spreadsheetId = env.SPREADSHEET_ID?.trim() ?? '';
  const jwtSecret = env.JWT_SECRET?.trim() ?? '';
  const appOrigin = env.APP_ORIGIN?.trim() ?? '';

  const allPresentAndNonPlaceholder =
    !isPlaceholderValue(googleServiceAccountEmail) &&
    !isPlaceholderValue(googlePrivateKey) &&
    !isPlaceholderValue(spreadsheetId) &&
    !isPlaceholderValue(jwtSecret) &&
    jwtSecret.length >= 32 &&
    !isPlaceholderValue(appOrigin);

  // CRITICAL SECURITY INVARIANT:
  // Development preview mode is strictly forbidden in production runtimes.
  const isDevelopmentPreviewAllowed = !isProduction && !allPresentAndNonPlaceholder;

  return {
    googleServiceAccountEmail,
    googlePrivateKey,
    spreadsheetId,
    jwtSecret,
    appOrigin,
    isProduction,
    isConfigured: allPresentAndNonPlaceholder,
    isDevelopmentPreviewAllowed,
  };
}
