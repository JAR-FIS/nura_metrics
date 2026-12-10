import crypto from 'crypto';
import {
  changePasswordSchema,
  createBrandSchema,
  createUserSchema,
  dashboardQuerySchema,
  loginFormSchema,
  normalizeUsername,
  resetUserPasswordSchema,
  updateBrandSchema,
  updateUserStatusSchema,
} from '../../../shared/schemas';
import type {
  ConnectivityStatus,
  GlossaryItem,
  PublicGlossaryItem,
  RuntimeStatusResponse,
  SessionRecord,
  UserRecord,
  UserRole,
} from '../../../shared/types';
import {
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  defaultLoginRateLimiter,
  hashPassword,
  isUserLocked,
  parseCookieHeader,
  runDummyPasswordCheck,
  signSessionToken,
  toSessionUser,
  verifyPassword,
  verifySessionToken,
  type BoundedLoginRateLimiter,
} from './auth';
import { loadServerConfig, normalizeOrigin, type ServerConfig } from './config';
import { GoogleSheetsRepository } from './google-sheets-repository';
import {
  DevFixtureRepository,
  UnconfiguredProductionRepository,
  type NuraDataRepository,
} from './repository';
import { GoogleSheetsApiClient, SheetsServiceError } from './sheets-client';

export interface NormalizedApiRequest {
  method: string;
  path: string;
  query: Record<string, string | undefined>;
  headers: Record<string, string | undefined>;
  body: unknown;
  clientAddress?: string;
}

export interface NormalizedApiResponse {
  status: number;
  headers: Record<string, string>;
  setCookies?: string[];
  body: unknown;
}

export interface RouterDependencies {
  repository?: NuraDataRepository;
  now?: () => Date;
  rateLimiter?: BoundedLoginRateLimiter;
  bcryptCost?: number;
}

const MUTATION_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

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
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  };

  if (config.appOrigin && requestOrigin && normalizeOrigin(requestOrigin) === config.appOrigin) {
    headers['Access-Control-Allow-Origin'] = config.appOrigin;
    headers['Access-Control-Allow-Credentials'] = 'true';
    headers['Vary'] = 'Origin';
  }

  return headers;
}

function resolveRepository(
  config: ServerConfig,
  injected?: NuraDataRepository,
): NuraDataRepository {
  if (injected) {
    return injected;
  }
  if (config.dataSource === 'development_fixtures' && config.isDevelopmentPreviewAllowed) {
    return new DevFixtureRepository();
  }
  if (!config.isConfigured) {
    return new UnconfiguredProductionRepository();
  }
  const sheetsClient = GoogleSheetsApiClient.fromConfig(config);
  return new GoogleSheetsRepository(sheetsClient);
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

function hasForgedDevHeaders(headers: Record<string, string | undefined>): boolean {
  return (
    getHeader(headers, 'x-nura-dev-role') !== undefined ||
    getHeader(headers, 'x-nura-dev-session') !== undefined
  );
}

function isJsonContentType(headers: Record<string, string | undefined>): boolean {
  const ct = getHeader(headers, 'content-type') ?? '';
  return ct.toLowerCase().includes('application/json');
}

function toPublicGlossaryAllowlist(items: GlossaryItem[]): PublicGlossaryItem[] {
  return items.map((item) => ({
    id: item.id,
    slug: item.slug,
    istilah: item.istilah,
    istilah_en: item.istilah_en,
    ringkasan: item.ringkasan,
    ringkasan_en: item.ringkasan_en,
    definisi: item.definisi,
    definisi_en: item.definisi_en,
    rumus: item.rumus,
    rumus_en: item.rumus_en,
    contoh: item.contoh,
    contoh_en: item.contoh_en,
    cara_membaca: item.cara_membaca,
    cara_membaca_en: item.cara_membaca_en,
    urutan: item.urutan,
  }));
}

function toSanitizedErrorResponse(
  error: unknown,
  headers: Record<string, string>,
): NormalizedApiResponse {
  if (error instanceof SheetsServiceError) {
    return {
      status: error.statusCode,
      headers,
      body: {
        error: error.message,
        code: error.code,
      },
    };
  }
  const statusCode =
    error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
      ? error.statusCode
      : 500;
  return {
    status: statusCode,
    headers,
    body: {
      error:
        statusCode === 503
          ? 'Database service is unavailable.'
          : 'An unexpected server error occurred.',
      code: statusCode === 503 ? 'SERVICE_UNAVAILABLE' : 'INTERNAL_ERROR',
    },
  };
}

async function authenticateLiveSession(params: {
  req: NormalizedApiRequest;
  config: ServerConfig;
  repository: NuraDataRepository;
  now: Date;
}): Promise<{ user: UserRecord; session: SessionRecord } | null> {
  const cookies = parseCookieHeader(getHeader(params.req.headers, 'cookie'));
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const claims = await verifySessionToken(token, params.config.jwtSecret, params.now);
  if (!claims) return null;

  if (!params.repository.getUserAndSession) {
    return null;
  }

  // Always check live Users & Sessions records (no stale authorization caches)
  const { user, session } = await params.repository.getUserAndSession(claims.sub, claims.sid);
  if (!user || !session) return null;

  if (!user.aktif) return null;
  if (session.user_id !== user.id) return null;
  if (session.dicabut_pada) return null;

  const expiresAtMs = Date.parse(session.berakhir_pada);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= params.now.getTime()) {
    return null;
  }

  return { user, session };
}

/**
 * Shared single-router API handler used by BOTH Netlify Functions (`netlify/functions/api.ts`)
 * and the thin Express local dev adapter (`server.ts`).
 */
export async function handleApiRequest(
  req: NormalizedApiRequest,
  env: Record<string, string | undefined> = process.env,
  deps: RouterDependencies = {},
): Promise<NormalizedApiResponse> {
  const config = loadServerConfig(env);
  const nowFn = deps.now ?? (() => new Date());
  const now = nowFn();
  const rateLimiter = deps.rateLimiter ?? defaultLoginRateLimiter;
  const requestOrigin = getHeader(req.headers, 'origin');
  const headers = buildSecurityHeaders(config, requestOrigin);
  const route = normalizeRoutePath(req.path);
  const method = req.method.toUpperCase();
  const isLiveMode = config.dataSource === 'google_sheets';

  // Reject forged development preview headers in live mode or production
  if (isLiveMode && hasForgedDevHeaders(req.headers)) {
    return {
      status: 403,
      headers,
      body: {
        error: 'Development preview headers are rejected in live mode.',
        code: 'FORBIDDEN_DEV_HEADER',
      },
    };
  }

  // Minimal non-sensitive health endpoint distinguishing configuration readiness vs connectivity
  if (method === 'GET' && route === '/health') {
    let connectivity: ConnectivityStatus = 'unconfigured';
    if (!isLiveMode) {
      connectivity = 'fixture_mode';
    } else if (config.isConfigured || deps.repository) {
      const repo = resolveRepository(config, deps.repository);
      if (repo.checkConnectivity) {
        try {
          const check = await repo.checkConnectivity();
          connectivity = check.ok ? 'connected' : 'unreachable';
        } catch {
          connectivity = 'unreachable';
        }
      }
    }

    const payload: RuntimeStatusResponse = {
      app: 'Nura Metrics',
      phase: '02',
      timezone: 'Asia/Jakarta',
      currency: 'IDR',
      isProduction: config.isProduction,
      isDevelopmentPreview: config.isDevelopmentPreviewAllowed,
      dataSource: config.dataSource,
      configured: config.isConfigured,
      connectivity,
    };

    const failClosedHealth = isLiveMode && (!config.isConfigured && !deps.repository);
    return {
      status: failClosedHealth ? 503 : 200,
      headers,
      body: payload,
    };
  }

  // Fail closed when live mode is active and required configuration is missing/invalid
  if (isLiveMode && !config.isConfigured && !deps.repository) {
    return {
      status: 503,
      headers,
      body: {
        error: 'Service unavailable: required server configuration is missing or invalid.',
        code: 'SERVER_NOT_CONFIGURED',
      },
    };
  }

  // Strict Origin validation on ALL browser state-changing API requests in live mode
  // Never trusts X-Forwarded headers or arbitrary preview origins.
  if (isLiveMode && MUTATION_METHODS.has(method)) {
    const normalizedReqOrigin = normalizeOrigin(requestOrigin);
    if (!requestOrigin || !normalizedReqOrigin || normalizedReqOrigin !== config.appOrigin) {
      return {
        status: 403,
        headers,
        body: {
          error: 'Forbidden origin.',
          code: 'FORBIDDEN_ORIGIN',
        },
      };
    }
  }

  const repository = resolveRepository(config, deps.repository);

  try {
    // Public glossary endpoint (no private business or account data; strict field allowlist)
    if (method === 'GET' && route === '/public/glossary') {
      const items = await repository.getGlossary({ publicOnly: true });
      return {
        status: 200,
        headers: {
          ...headers,
          'Cache-Control': 'public, max-age=60',
        },
        body: {
          isDevelopmentPreview: !isLiveMode,
          dataSource: repository.mode,
          items: toPublicGlossaryAllowlist(items),
        },
      };
    }

    // -------------------------------------------------------------------------
    // LIVE MODE AUTHENTICATION & AUTHORIZATION (Google Sheets Users + Sessions)
    // -------------------------------------------------------------------------
    if (isLiveMode) {
      if (method === 'POST' && route === '/auth/login') {
        if (!isJsonContentType(req.headers)) {
          return {
            status: 415,
            headers,
            body: { error: 'Content-Type must be application/json.', code: 'UNSUPPORTED_MEDIA_TYPE' },
          };
        }

        const parsed = loginFormSchema.safeParse(req.body);
        if (!parsed.success) {
          return {
            status: 400,
            headers,
            body: {
              error: 'Invalid login payload.',
              code: 'INVALID_PAYLOAD',
              issues: parsed.error.issues,
            },
          };
        }

        const normalizedUsername = normalizeUsername(parsed.data.username);
        const rawPassword = parsed.data.password;

        // Bounded per-instance abuse protection (covers unknown usernames too)
        const ipKey = `ip:${req.clientAddress || 'unknown'}`;
        const userKey = `user:${normalizedUsername}`;
        const ipLimit = rateLimiter.checkAndConsume(ipKey, now.getTime());
        const userLimit = rateLimiter.checkAndConsume(userKey, now.getTime());
        if (!ipLimit.allowed || !userLimit.allowed) {
          return {
            status: 429,
            headers: {
              ...headers,
              'Retry-After': String(Math.max(ipLimit.retryAfterSeconds, userLimit.retryAfterSeconds)),
            },
            body: {
              error: 'Too many login attempts. Please try again later.',
              code: 'RATE_LIMITED',
            },
          };
        }

        const genericAuthFailure: NormalizedApiResponse = {
          status: 401,
          headers,
          body: {
            error: 'Invalid username or password.',
            code: 'INVALID_CREDENTIALS',
          },
        };

        const user = await repository.findUserByUsername?.(normalizedUsername);
        if (!user || !user.aktif) {
          await runDummyPasswordCheck(rawPassword);
          return genericAuthFailure;
        }

        // Reject login while persistent lockout is active
        if (isUserLocked(user, now)) {
          await runDummyPasswordCheck(rawPassword);
          return genericAuthFailure;
        }

        const passwordMatches = await verifyPassword(rawPassword, user.password_hash);
        if (!passwordMatches) {
          // If an old lock already expired, start a fresh consecutive failure count from 1
          const lockExpired =
            Boolean(user.terkunci_sampai) && !isUserLocked(user, now);
          const nextFailures = lockExpired ? 1 : user.gagal_login + 1;
          const nextLockedUntil =
            nextFailures >= MAX_FAILED_LOGIN_ATTEMPTS
              ? new Date(now.getTime() + LOCKOUT_DURATION_MS).toISOString()
              : '';

          await repository.recordFailedLogin?.({
            userId: user.id,
            gagalLogin: nextFailures,
            terkunciSampai: nextLockedUntil,
          });
          return genericAuthFailure;
        }

        // Valid credentials: create persistent session, reset failures, issue signed HS256 JWT cookie
        const sessionId = crypto.randomUUID();
        const { token, issuedAtIso, expiresAtIso } = await signSessionToken({
          userId: user.id,
          sessionId,
          jwtSecret: config.jwtSecret,
          now,
          ttlSeconds: SESSION_TTL_SECONDS,
        });

        await repository.recordSuccessfulLoginAndCreateSession?.({
          userId: user.id,
          loginTerakhir: issuedAtIso,
          session: {
            id: sessionId,
            user_id: user.id,
            dibuat_pada: issuedAtIso,
            berakhir_pada: expiresAtIso,
            dicabut_pada: '',
          },
        });

        rateLimiter.reset(userKey);

        return {
          status: 200,
          headers,
          setCookies: [buildSessionCookieHeader(token, config)],
          body: {
            isDevelopmentPreview: false,
            dataSource: repository.mode,
            user: toSessionUser(user),
          },
        };
      }

      if (method === 'POST' && route === '/auth/logout') {
        const cookies = parseCookieHeader(getHeader(req.headers, 'cookie'));
        const token = cookies[SESSION_COOKIE_NAME];
        if (token) {
          const claims = await verifySessionToken(token, config.jwtSecret, now);
          if (claims) {
            await repository.revokeSession?.(claims.sid, now.toISOString());
          }
        }
        return {
          status: 200,
          headers,
          setCookies: [buildClearSessionCookieHeader(config)],
          body: { ok: true },
        };
      }

      // Authenticate all remaining live endpoints using HttpOnly cookie + live Sessions & Users check
      const authContext = await authenticateLiveSession({ req, config, repository, now });
      if (!authContext) {
        return {
          status: 401,
          headers,
          setCookies:
            route === '/auth/me' ? [buildClearSessionCookieHeader(config)] : undefined,
          body: {
            error: 'Authentication required.',
            code: 'UNAUTHENTICATED',
          },
        };
      }

      const { user } = authContext;

      if (method === 'GET' && route === '/auth/me') {
        return {
          status: 200,
          headers,
          body: {
            isDevelopmentPreview: false,
            dataSource: repository.mode,
            user: toSessionUser(user),
          },
        };
      }

      if (method === 'POST' && route === '/auth/password') {
        if (!isJsonContentType(req.headers)) {
          return {
            status: 415,
            headers,
            body: { error: 'Content-Type must be application/json.', code: 'UNSUPPORTED_MEDIA_TYPE' },
          };
        }

        const parsed = changePasswordSchema.safeParse(req.body);
        if (!parsed.success) {
          return {
            status: 400,
            headers,
            body: {
              error: 'Invalid password change payload.',
              code: 'INVALID_PAYLOAD',
              issues: parsed.error.issues,
            },
          };
        }

        const currentMatches = await verifyPassword(parsed.data.currentPassword, user.password_hash);
        if (!currentMatches) {
          return {
            status: 400,
            headers,
            body: {
              error: 'Current password is incorrect.',
              code: 'INVALID_CURRENT_PASSWORD',
            },
          };
        }

        const newHash = await hashPassword(parsed.data.newPassword, deps.bcryptCost);
        const newSessionId = crypto.randomUUID();
        const { token, issuedAtIso, expiresAtIso } = await signSessionToken({
          userId: user.id,
          sessionId: newSessionId,
          jwtSecret: config.jwtSecret,
          now,
          ttlSeconds: SESSION_TTL_SECONDS,
        });

        // Persist hash + clear wajib_ganti_password + revoke prior sessions BEFORE issuing fresh cookie
        await repository.updatePasswordAndRotateSession?.({
          userId: user.id,
          newPasswordHash: newHash,
          revokedAt: issuedAtIso,
          newSession: {
            id: newSessionId,
            user_id: user.id,
            dibuat_pada: issuedAtIso,
            berakhir_pada: expiresAtIso,
            dicabut_pada: '',
          },
        });

        return {
          status: 200,
          headers,
          setCookies: [buildSessionCookieHeader(token, config)],
          body: {
            ok: true,
            user: {
              ...toSessionUser(user),
              wajib_ganti_password: false,
            },
          },
        };
      }

      // Server-side forced password-change enforcement (cannot be bypassed by direct API calls)
      if (user.wajib_ganti_password) {
        return {
          status: 403,
          headers,
          body: {
            error: 'Password change is required before accessing application data.',
            code: 'PASSWORD_CHANGE_REQUIRED',
          },
        };
      }

      // Brand Management routes (accessible to both Superadmin and User)
      if (route === '/brands') {
        if (method === 'GET') {
          const brands = await repository.getBrands();
          return {
            status: 200,
            headers,
            body: {
              isDevelopmentPreview: false,
              dataSource: repository.mode,
              brands,
            },
          };
        }

        if (method === 'POST') {
          if (!isJsonContentType(req.headers)) {
            return {
              status: 415,
              headers,
              body: { error: 'Content-Type must be application/json.', code: 'UNSUPPORTED_MEDIA_TYPE' },
            };
          }

          const parsed = createBrandSchema.safeParse(req.body);
          if (!parsed.success) {
            return {
              status: 400,
              headers,
              body: {
                error: 'Invalid brand payload.',
                code: 'INVALID_PAYLOAD',
                issues: parsed.error.issues,
              },
            };
          }

          if (!repository.createBrand) {
            return {
              status: 503,
              headers,
              body: { error: 'Brand creation is unavailable.', code: 'SERVICE_UNAVAILABLE' },
            };
          }

          const created = await repository.createBrand({
            id: crypto.randomUUID(),
            nama: parsed.data.nama,
            margin: parsed.data.margin,
            actorUsername: user.username,
            nowIso: now.toISOString(),
          });

          return {
            status: 201,
            headers,
            body: {
              isDevelopmentPreview: false,
              dataSource: repository.mode,
              brand: created,
            },
          };
        }

        return {
          status: 405,
          headers,
          body: { error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' },
        };
      }

      const brandIdMatch = /^\/brands\/([^/]+)$/.exec(route);
      if (brandIdMatch) {
        if (method !== 'PATCH') {
          return {
            status: 405,
            headers,
            body: { error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' },
          };
        }

        if (!isJsonContentType(req.headers)) {
          return {
            status: 415,
            headers,
            body: { error: 'Content-Type must be application/json.', code: 'UNSUPPORTED_MEDIA_TYPE' },
          };
        }

        const brandId = decodeURIComponent(brandIdMatch[1]).trim();
        if (!brandId) {
          return {
            status: 400,
            headers,
            body: { error: 'Invalid brand identifier.', code: 'INVALID_ID' },
          };
        }

        const parsed = updateBrandSchema.safeParse(req.body);
        if (!parsed.success) {
          return {
            status: 400,
            headers,
            body: {
              error: 'Invalid brand update payload.',
              code: 'INVALID_PAYLOAD',
              issues: parsed.error.issues,
            },
          };
        }

        if (!repository.updateBrand) {
          return {
            status: 503,
            headers,
            body: { error: 'Brand update is unavailable.', code: 'SERVICE_UNAVAILABLE' },
          };
        }

        const updated = await repository.updateBrand({
          id: brandId,
          nama: parsed.data.nama,
          margin: parsed.data.margin,
          aktif: parsed.data.aktif,
          expectedUpdatedAt: parsed.data.expectedUpdatedAt,
          actorUsername: user.username,
          nowIso: now.toISOString(),
        });

        return {
          status: 200,
          headers,
          body: {
            isDevelopmentPreview: false,
            dataSource: repository.mode,
            brand: updated,
          },
        };
      }

      // Superadmin-only Account Management routes (server-authoritative role from Google Sheets Users tab)
      if (route === '/users' || route.startsWith('/users/')) {
        if (user.role !== 'superadmin') {
          return {
            status: 403,
            headers,
            body: { error: 'Superadmin role required.', code: 'FORBIDDEN_ROLE' },
          };
        }

        if (route === '/users') {
          if (method === 'GET') {
            const users = (await repository.listUsers?.()) ?? [];
            return {
              status: 200,
              headers,
              body: {
                isDevelopmentPreview: false,
                dataSource: repository.mode,
                users,
              },
            };
          }

          if (method === 'POST') {
            if (!isJsonContentType(req.headers)) {
              return {
                status: 415,
                headers,
                body: { error: 'Content-Type must be application/json.', code: 'UNSUPPORTED_MEDIA_TYPE' },
              };
            }

            const parsed = createUserSchema.safeParse(req.body);
            if (!parsed.success) {
              return {
                status: 400,
                headers,
                body: {
                  error: 'Invalid user account payload.',
                  code: 'INVALID_PAYLOAD',
                  issues: parsed.error.issues,
                },
              };
            }

            if (!repository.createUser) {
              return {
                status: 503,
                headers,
                body: { error: 'Account creation is unavailable.', code: 'SERVICE_UNAVAILABLE' },
              };
            }

            const passwordHash = await hashPassword(parsed.data.temporaryPassword, deps.bcryptCost);
            const createdUser = await repository.createUser({
              id: crypto.randomUUID(),
              username: parsed.data.username,
              nama: parsed.data.nama,
              passwordHash,
              role: parsed.data.role,
              actorUsername: user.username,
              nowIso: now.toISOString(),
            });

            return {
              status: 201,
              headers,
              body: {
                isDevelopmentPreview: false,
                dataSource: repository.mode,
                user: createdUser,
              },
            };
          }

          return {
            status: 405,
            headers,
            body: { error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' },
          };
        }

        const userResetMatch = /^\/users\/([^/]+)\/reset$/.exec(route);
        if (userResetMatch) {
          if (method !== 'POST') {
            return {
              status: 405,
              headers,
              body: { error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' },
            };
          }

          if (!isJsonContentType(req.headers)) {
            return {
              status: 415,
              headers,
              body: { error: 'Content-Type must be application/json.', code: 'UNSUPPORTED_MEDIA_TYPE' },
            };
          }

          const targetUserId = decodeURIComponent(userResetMatch[1]).trim();
          if (!targetUserId) {
            return {
              status: 400,
              headers,
              body: { error: 'Invalid user identifier.', code: 'INVALID_ID' },
            };
          }

          if (targetUserId === user.id) {
            return {
              status: 400,
              headers,
              body: {
                error: 'Use the Profile page to change your own password.',
                code: 'SELF_RESET_USE_PROFILE',
              },
            };
          }

          const parsed = resetUserPasswordSchema.safeParse(req.body);
          if (!parsed.success) {
            return {
              status: 400,
              headers,
              body: {
                error: 'Invalid password reset payload.',
                code: 'INVALID_PAYLOAD',
                issues: parsed.error.issues,
              },
            };
          }

          if (!repository.resetUserPassword) {
            return {
              status: 503,
              headers,
              body: { error: 'Password reset is unavailable.', code: 'SERVICE_UNAVAILABLE' },
            };
          }

          const newPasswordHash = await hashPassword(parsed.data.temporaryPassword, deps.bcryptCost);
          const result = await repository.resetUserPassword({
            userId: targetUserId,
            newPasswordHash,
            actorUserId: user.id,
            revokedAt: now.toISOString(),
          });

          return {
            status: 200,
            headers,
            body: {
              isDevelopmentPreview: false,
              dataSource: repository.mode,
              ok: true,
              user: result.user,
              revokedSessions: result.revokedSessions,
            },
          };
        }

        const userIdMatch = /^\/users\/([^/]+)$/.exec(route);
        if (userIdMatch) {
          if (method !== 'PATCH') {
            return {
              status: 405,
              headers,
              body: { error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' },
            };
          }

          if (!isJsonContentType(req.headers)) {
            return {
              status: 415,
              headers,
              body: { error: 'Content-Type must be application/json.', code: 'UNSUPPORTED_MEDIA_TYPE' },
            };
          }

          const targetUserId = decodeURIComponent(userIdMatch[1]).trim();
          if (!targetUserId) {
            return {
              status: 400,
              headers,
              body: { error: 'Invalid user identifier.', code: 'INVALID_ID' },
            };
          }

          const parsed = updateUserStatusSchema.safeParse(req.body);
          if (!parsed.success) {
            return {
              status: 400,
              headers,
              body: {
                error: 'Invalid account status payload.',
                code: 'INVALID_PAYLOAD',
                issues: parsed.error.issues,
              },
            };
          }

          if (!repository.updateUserStatus) {
            return {
              status: 503,
              headers,
              body: { error: 'Account status update is unavailable.', code: 'SERVICE_UNAVAILABLE' },
            };
          }

          const result = await repository.updateUserStatus({
            userId: targetUserId,
            aktif: parsed.data.aktif,
            expectedAktif: parsed.data.expectedAktif,
            actorUserId: user.id,
            revokedAt: now.toISOString(),
          });

          return {
            status: 200,
            headers,
            body: {
              isDevelopmentPreview: false,
              dataSource: repository.mode,
              user: result.user,
              revokedSessions: result.revokedSessions,
            },
          };
        }

        return {
          status: 404,
          headers,
          body: { error: 'Route not found.', code: 'NOT_FOUND', route },
        };
      }

      if (method === 'GET' && route === '/meta') {
        const meta = await repository.getMetaData();
        return {
          status: 200,
          headers,
          body: {
            isDevelopmentPreview: false,
            dataSource: repository.mode,
            brands: meta.brands,
            categories: meta.categories,
            options: meta.options,
          },
        };
      }

      if (method === 'GET' && route === '/glossary') {
        const items = await repository.getGlossary({ publicOnly: false });
        return {
          status: 200,
          headers,
          body: {
            isDevelopmentPreview: false,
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
            body: {
              error: 'Invalid dashboard query parameters.',
              code: 'INVALID_QUERY',
              issues: parsedQuery.error.issues,
            },
          };
        }

        const livePlaceholder = await repository.getDashboardPreview({
          brandId: parsedQuery.data.brand,
          periodKey: parsedQuery.data.period,
          comparePrevious: parsedQuery.data.compare === 'true',
        });

        return {
          status: 200,
          headers,
          body: livePlaceholder,
        };
      }

      return {
        status: 404,
        headers,
        body: { error: 'Route not found.', code: 'NOT_FOUND', route },
      };
    }

    // -------------------------------------------------------------------------
    // ISOLATED NON-PRODUCTION DEVELOPMENT FIXTURE MODE (Never active in production or live mode)
    // -------------------------------------------------------------------------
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

    const devSessionActive = getHeader(req.headers, 'x-nura-dev-session') === 'active';
    const devRole = resolveDevPreviewRole(req.headers);

    if (method === 'GET' && route === '/auth/me') {
      if (!devSessionActive) {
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

    if (!devSessionActive) {
      return {
        status: 401,
        headers,
        body: { error: 'Authentication required.' },
      };
    }

    if (method === 'POST' && route === '/auth/password') {
      return {
        status: 501,
        headers,
        body: {
          error: 'Password updates require live Google Sheets mode.',
          code: 'FIXTURE_MODE_READONLY',
        },
      };
    }

    if (route === '/brands' || route.startsWith('/brands/')) {
      if (method === 'GET' && route === '/brands') {
        const brands = await repository.getBrands();
        return {
          status: 200,
          headers,
          body: {
            isDevelopmentPreview: true,
            dataSource: repository.mode,
            brands,
          },
        };
      }
      return {
        status: 501,
        headers,
        body: {
          error: 'Brand mutations require live Google Sheets mode.',
          code: 'FIXTURE_MODE_READONLY',
        },
      };
    }

    if (route === '/users' || route.startsWith('/users/')) {
      if (devRole !== 'superadmin') {
        return {
          status: 403,
          headers,
          body: { error: 'Superadmin role required.', code: 'FORBIDDEN_ROLE' },
        };
      }
      if (method === 'GET' && route === '/users') {
        const users = (await repository.listUsers?.()) ?? [];
        return {
          status: 200,
          headers,
          body: {
            isDevelopmentPreview: true,
            dataSource: repository.mode,
            users,
          },
        };
      }
      return {
        status: 501,
        headers,
        body: {
          error: 'Account mutations require live Google Sheets mode.',
          code: 'FIXTURE_MODE_READONLY',
        },
      };
    }

    if (method === 'GET' && route === '/meta') {
      const meta = await repository.getMetaData();
      return {
        status: 200,
        headers,
        body: {
          isDevelopmentPreview: true,
          dataSource: repository.mode,
          brands: meta.brands,
          categories: meta.categories,
          options: meta.options,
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
  } catch (error) {
    return toSanitizedErrorResponse(error, headers);
  }
}
