import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { BCRYPT_MAX_UTF8_BYTES, getUtf8ByteLength } from '../../../shared/schemas';
import type { SessionUser, UserRecord } from '../../../shared/types';
import type { ServerConfig } from './config';

export const SESSION_COOKIE_NAME = 'nura_session';
export const JWT_ISSUER = 'nura-metrics';
export const JWT_AUDIENCE = 'nura-metrics-app';
export const SESSION_TTL_SECONDS = 8 * 60 * 60; // Maximum 8 hours
export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
export const DEFAULT_BCRYPT_COST = 12;

/**
 * Valid pre-generated bcrypt hash (cost 10) used solely for constant-time comparison
 * when a login request targets an unknown or locked username, reducing timing enumeration.
 */
const DUMMY_BCRYPT_HASH = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export interface VerifiedSessionClaims {
  sub: string;
  sid: string;
  iat: number;
  exp: number;
}

export async function hashPassword(
  password: string,
  costFactor = DEFAULT_BCRYPT_COST,
): Promise<string> {
  if (getUtf8ByteLength(password) > BCRYPT_MAX_UTF8_BYTES) {
    throw new Error('Password exceeds bcrypt 72-byte UTF-8 limit.');
  }
  const salt = await bcrypt.genSalt(costFactor);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash || getUtf8ByteLength(password) > BCRYPT_MAX_UTF8_BYTES) {
    return false;
  }
  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}

export async function runDummyPasswordCheck(password: string): Promise<void> {
  try {
    await bcrypt.compare(password.slice(0, 72) || 'dummy', DUMMY_BCRYPT_HASH);
  } catch {
    // Ignore errors during timing mitigation
  }
}

export function isUserLocked(user: UserRecord, now: Date): boolean {
  if (!user.terkunci_sampai) return false;
  const lockedUntilMs = Date.parse(user.terkunci_sampai);
  if (!Number.isFinite(lockedUntilMs)) return false;
  return lockedUntilMs > now.getTime();
}

export function toSessionUser(user: UserRecord): SessionUser {
  return {
    id: user.id,
    username: user.username,
    nama: user.nama,
    role: user.role,
    wajib_ganti_password: user.wajib_ganti_password,
    isDevelopmentPreview: false,
  };
}

export async function signSessionToken(params: {
  userId: string;
  sessionId: string;
  jwtSecret: string;
  now?: Date;
  ttlSeconds?: number;
}): Promise<{ token: string; issuedAtIso: string; expiresAtIso: string }> {
  const nowDate = params.now ?? new Date();
  const iat = Math.floor(nowDate.getTime() / 1000);
  const ttl = Math.min(Math.max(1, params.ttlSeconds ?? SESSION_TTL_SECONDS), SESSION_TTL_SECONDS);
  const exp = iat + ttl;
  const secretKey = new TextEncoder().encode(params.jwtSecret);

  const token = await new SignJWT({ sid: params.sessionId })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(params.userId)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt(iat)
    .setExpirationTime(exp)
    .sign(secretKey);

  return {
    token,
    issuedAtIso: new Date(iat * 1000).toISOString(),
    expiresAtIso: new Date(exp * 1000).toISOString(),
  };
}

export async function verifySessionToken(
  token: string,
  jwtSecret: string,
  now?: Date,
): Promise<VerifiedSessionClaims | null> {
  if (!token || !jwtSecret) return null;
  try {
    const secretKey = new TextEncoder().encode(jwtSecret);
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      currentDate: now,
    });

    const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
    const sid = typeof payload.sid === 'string' ? payload.sid.trim() : '';
    const iat = typeof payload.iat === 'number' ? payload.iat : 0;
    const exp = typeof payload.exp === 'number' ? payload.exp : 0;

    if (!sub || !sid || !iat || !exp) {
      return null;
    }

    // Enforce maximum 8-hour token lifetime even if a token was minted with a longer exp
    if (exp - iat > SESSION_TTL_SECONDS || exp <= iat) {
      return null;
    }

    return { sub, sid, iat, exp };
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    const rawVal = pair.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function shouldUseSecureCookie(config: ServerConfig): boolean {
  return config.isProduction || config.appOrigin.startsWith('https://');
}

export function buildSessionCookieHeader(token: string, config: ServerConfig): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (shouldUseSecureCookie(config)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookieHeader(config: ServerConfig): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (shouldUseSecureCookie(config)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

interface RateBucket {
  count: number;
  resetAtMs: number;
}

/**
 * Bounded per-instance sliding-window abuse protection for repeated login requests,
 * including unknown usernames. Supplements (never replaces) persistent Google Sheets
 * account lockout (gagal_login / terkunci_sampai).
 */
export class BoundedLoginRateLimiter {
  private readonly buckets = new Map<string, RateBucket>();
  private readonly maxEntries: number;
  private readonly windowMs: number;
  private readonly maxAttemptsPerWindow: number;

  constructor(options?: {
    maxEntries?: number;
    windowMs?: number;
    maxAttemptsPerWindow?: number;
  }) {
    this.maxEntries = options?.maxEntries ?? 2000;
    this.windowMs = options?.windowMs ?? 15 * 60 * 1000;
    this.maxAttemptsPerWindow = options?.maxAttemptsPerWindow ?? 20;
  }

  private prune(nowMs: number): void {
    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.resetAtMs <= nowMs) {
        this.buckets.delete(key);
      }
    }
    while (this.buckets.size >= this.maxEntries) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
  }

  checkAndConsume(key: string, nowMs: number): { allowed: boolean; retryAfterSeconds: number } {
    this.prune(nowMs);
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAtMs <= nowMs) {
      this.buckets.set(key, { count: 1, resetAtMs: nowMs + this.windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (existing.count >= this.maxAttemptsPerWindow) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000));
      return { allowed: false, retryAfterSeconds };
    }

    existing.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }

  clear(): void {
    this.buckets.clear();
  }
}

export const defaultLoginRateLimiter = new BoundedLoginRateLimiter();
