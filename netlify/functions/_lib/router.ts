import { dashboardQuerySchema, loginFormSchema } from '../../../shared/schemas';
import type { RuntimeStatusResponse, UserRole } from '../../../shared/types';
import { loadServerConfig, type ServerConfig } from './config';
import {
  DevFixtureRepository,
  UnconfiguredProductionRepository,
  type NuraDataRepository,
} from './repository';

export interface NormalizedApiRequest {
  method: string;
  path: string;
  query: Record<string, string | undefined>;
  headers: Record<string, string | undefined>;
  body: unknown;
}

export interface NormalizedApiResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

function getHeader(headers: Record<string, string | undefined>, name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) {
      return val;
    }
  }
  return undefined;
}

function buildSecurityHeaders(config: ServerConfig, requestOrigin?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };

  if (config.appOrigin && requestOrigin && requestOrigin === config.appOrigin) {
    headers['Access-Control-Allow-Origin'] = config.appOrigin;
    headers['Vary'] = 'Origin';
  }

  return headers;
}

function resolveRepository(config: ServerConfig): NuraDataRepository {
  if (config.isDevelopmentPreviewAllowed) {
    return new DevFixtureRepository();
  }
  return new UnconfiguredProductionRepository();
}

function normalizeRoutePath(rawPath: string): string {
  let clean = rawPath.split('?')[0] || '/';
  clean = clean.replace(/^\/\.netlify\/functions\/api/, '');
  clean = clean.replace(/^\/api/, '');
  if (!clean.startsWith('/')) {
    clean = `/${clean}`;
  }
  if (clean.length > 1 && clean.endsWith('/')) {
    clean = clean.slice(0, -1);
  }
  return clean;
}

function resolveDevPreviewRole(headers: Record<string, string | undefined>): UserRole {
  const raw = getHeader(headers, 'x-nura-dev-role');
  return raw === 'user' ? 'user' : 'superadmin';
}

/**
 * Shared single-router API handler used by BOTH Netlify Functions (`netlify/functions/api.ts`)
 * and the thin Express local dev adapter (`server.ts`).
 */
export async function handleApiRequest(
  req: NormalizedApiRequest,
  env: Record<string, string | undefined> = process.env,
): Promise<NormalizedApiResponse> {
  const config = loadServerConfig(env);
  const requestOrigin = getHeader(req.headers, 'origin');
  const headers = buildSecurityHeaders(config, requestOrigin);
  const route = normalizeRoutePath(req.path);
  const method = req.method.toUpperCase();

  // Origin check for state-changing requests when APP_ORIGIN is configured in production
  if (
    config.isProduction &&
    ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method) &&
    config.appOrigin &&
    requestOrigin &&
    requestOrigin !== config.appOrigin
  ) {
    return {
      status: 403,
      headers,
      body: { error: 'Forbidden origin' },
    };
  }

  // Minimal non-sensitive health endpoint
  if (method === 'GET' && route === '/health') {
    const payload: RuntimeStatusResponse = {
      app: 'Nura Metrics',
      phase: '01A',
      timezone: 'Asia/Jakarta',
      currency: 'IDR',
      isProduction: config.isProduction,
      isDevelopmentPreview: config.isDevelopmentPreviewAllowed,
      configured: config.isConfigured,
    };
    return {
      status: config.isProduction && !config.isConfigured ? 503 : 200,
      headers,
      body: payload,
    };
  }

  // Production fail-closed gate: never expose fixtures or unauthenticated bypasses in production
  if (config.isProduction && !config.isConfigured) {
    return {
      status: 503,
      headers,
      body: {
        error: 'Service unavailable: required server configuration is missing.',
      },
    };
  }

  const repository = resolveRepository(config);

  // Public glossary endpoint (no private business data)
  if (method === 'GET' && route === '/public/glossary') {
    const items = await repository.getGlossary({ publicOnly: true });
    return {
      status: 200,
      headers: {
        ...headers,
        'Cache-Control': 'public, max-age=60',
      },
      body: {
        isDevelopmentPreview: config.isDevelopmentPreviewAllowed,
        dataSource: repository.mode,
        items,
      },
    };
  }

  // Auth login endpoint (Phase 01A foundation — production JWT + bcrypt implemented in Phase 01B)
  if (method === 'POST' && route === '/auth/login') {
    const parsed = loginFormSchema.safeParse(req.body);
    if (!parsed.success) {
      return {
        status: 400,
        headers,
        body: {
          error: 'Invalid login payload',
          issues: parsed.error.issues,
        },
      };
    }

    if (config.isProduction) {
      // Production fails closed until Phase 01B bcrypt + Google Sheets Users + JWT auth is completed.
      return {
        status: 501,
        headers,
        body: {
          error: 'Authentication provider is not enabled in this build.',
        },
      };
    }

    // Isolated development preview mode only (never reachable in production)
    const devRole = resolveDevPreviewRole(req.headers);
    const previewUser = repository.getDevPreviewUser?.(devRole);
    return {
      status: 200,
      headers,
      body: {
        isDevelopmentPreview: true,
        user: previewUser,
      },
    };
  }

  if (method === 'POST' && route === '/auth/logout') {
    return {
      status: 200,
      headers,
      body: { ok: true },
    };
  }

  // Protected route gate: in production, ALWAYS fail closed (401) until Phase 01B JWT verification is implemented.
  if (config.isProduction) {
    return {
      status: 401,
      headers,
      body: {
        error: 'Authentication required.',
      },
    };
  }

  // Non-production isolated preview guard
  const devSessionActive = getHeader(req.headers, 'x-nura-dev-session') === 'active';
  const devRole = resolveDevPreviewRole(req.headers);

  if (method === 'GET' && route === '/auth/me') {
    if (!config.isDevelopmentPreviewAllowed || !devSessionActive) {
      return {
        status: 401,
        headers,
        body: { error: 'Not authenticated' },
      };
    }
    return {
      status: 200,
      headers,
      body: {
        isDevelopmentPreview: true,
        user: repository.getDevPreviewUser?.(devRole),
      },
    };
  }

  if (!config.isDevelopmentPreviewAllowed || !devSessionActive) {
    return {
      status: 401,
      headers,
      body: { error: 'Authentication required.' },
    };
  }

  // Superadmin-only route protection check
  if (route === '/users' || route.startsWith('/users/')) {
    if (devRole !== 'superadmin') {
      return {
        status: 403,
        headers,
        body: { error: 'Superadmin role required.' },
      };
    }
    return {
      status: 200,
      headers,
      body: {
        isDevelopmentPreview: true,
        dataSource: repository.mode,
        phaseNotice: 'Account management CRUD will be wired in Phase 01B/02.',
        users: [
          {
            id: 'dev-superadmin-nura',
            username: 'admin.nura',
            nama: 'Nadya Kusuma',
            role: 'superadmin',
            aktif: true,
          },
          {
            id: 'dev-user-rina',
            username: 'rina',
            nama: 'Rina Putri',
            role: 'user',
            aktif: true,
          },
          {
            id: 'dev-user-dimas',
            username: 'dimas',
            nama: 'Dimas Pratama',
            role: 'user',
            aktif: true,
          },
        ],
      },
    };
  }

  if (method === 'GET' && route === '/meta') {
    const [brands, categories, options] = await Promise.all([
      repository.getBrands(),
      repository.getCategories(),
      repository.getOptions(),
    ]);
    return {
      status: 200,
      headers,
      body: {
        isDevelopmentPreview: true,
        dataSource: repository.mode,
        brands,
        categories,
        options,
      },
    };
  }

  if (method === 'GET' && route === '/glossary') {
    const items = await repository.getGlossary({ publicOnly: false });
    return {
      status: 200,
      headers,
      body: {
        isDevelopmentPreview: true,
        dataSource: repository.mode,
        items,
      },
    };
  }

  if (method === 'GET' && route === '/dashboard') {
    const parsedQuery = dashboardQuerySchema.safeParse({
      brand: req.query.brand ?? 'all',
      period: req.query.period ?? '2026-12',
      compare: req.query.compare ?? 'true',
    });

    if (!parsedQuery.success) {
      return {
        status: 400,
        headers,
        body: { error: 'Invalid dashboard query parameters', issues: parsedQuery.error.issues },
      };
    }

    const preview = await repository.getDashboardPreview({
      brandId: parsedQuery.data.brand,
      periodKey: parsedQuery.data.period,
      comparePrevious: parsedQuery.data.compare === 'true',
    });

    return {
      status: 200,
      headers,
      body: preview,
    };
  }

  return {
    status: 404,
    headers,
    body: {
      error: 'Route not found',
      route,
    },
  };
}
