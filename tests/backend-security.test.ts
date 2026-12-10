import { describe, expect, it } from 'vitest';
import { loadServerConfig, normalizePrivateKey } from '../netlify/functions/_lib/config';
import { handleApiRequest } from '../netlify/functions/_lib/router';

describe('backend fail-closed production security & RBAC', () => {
  it('never enables development preview mode in production even when env vars are missing', () => {
    const cfg = loadServerConfig({ NODE_ENV: 'production' });
    expect(cfg.isProduction).toBe(true);
    expect(cfg.isConfigured).toBe(false);
    expect(cfg.isDevelopmentPreviewAllowed).toBe(false);
    expect(cfg.dataSource).toBe('google_sheets');
  });

  it('normalizes escaped newlines in GOOGLE_PRIVATE_KEY and validates high-entropy JWT_SECRET', () => {
    const normalized = normalizePrivateKey('"-----BEGIN PRIVATE KEY-----\\nabc123\\n-----END PRIVATE KEY-----\\n"');
    expect(normalized).toContain('\n');
    expect(normalized.startsWith('-----BEGIN PRIVATE KEY-----')).toBe(true);

    const lowEntropyCfg = loadServerConfig({
      NODE_ENV: 'production',
      GOOGLE_SERVICE_ACCOUNT_EMAIL: 'svc@prod-project.iam.gserviceaccount.com',
      GOOGLE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\\nabcdef123456\\n-----END PRIVATE KEY-----',
      SPREADSHEET_ID: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
      JWT_SECRET: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      APP_ORIGIN: 'https://nurametrics.netlify.app',
    });
    expect(lowEntropyCfg.isConfigured).toBe(false);
    expect(lowEntropyCfg.missingOrInvalidVars).toContain('JWT_SECRET');
  });

  it('rejects forged dev preview headers in live/production mode with 403', async () => {
    const res = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: { brand: 'all', period: '2026-12', compare: 'true' },
        headers: {
          'x-nura-dev-session': 'active',
          'x-nura-dev-role': 'superadmin',
        },
        body: undefined,
      },
      { NODE_ENV: 'production' },
    );
    expect(res.status).toBe(403);
  });

  it('fails closed with 503 in production when configuration is missing', async () => {
    const res = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: { brand: 'all', period: '2026-12', compare: 'true' },
        headers: {},
        body: undefined,
      },
      { NODE_ENV: 'production' },
    );
    expect(res.status).toBe(503);
  });

  it('fails closed with 401 on protected endpoints in configured production without valid cookie', async () => {
    const prodEnv = {
      NODE_ENV: 'production',
      GOOGLE_SERVICE_ACCOUNT_EMAIL: 'svc@prod-project.iam.gserviceaccount.com',
      GOOGLE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\\nabcdef123456\\n-----END PRIVATE KEY-----',
      SPREADSHEET_ID: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
      JWT_SECRET: 'a_very_long_and_random_jwt_signing_secret_value_for_test_only_12345',
      APP_ORIGIN: 'https://nurametrics.netlify.app',
    };

    const res = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: {},
        headers: {},
        body: undefined,
      },
      prodEnv,
    );
    expect(res.status).toBe(401);
  });

  it('serves explicitly labeled development fixtures in unconfigured non-production preview and enforces superadmin RBAC', async () => {
    const devEnv = { NODE_ENV: 'development' };

    const unauth = await handleApiRequest(
      { method: 'GET', path: '/api/dashboard', query: {}, headers: {}, body: undefined },
      devEnv,
    );
    expect(unauth.status).toBe(401);

    const publicGlossary = await handleApiRequest(
      { method: 'GET', path: '/api/public/glossary', query: {}, headers: {}, body: undefined },
      devEnv,
    );
    expect(publicGlossary.status).toBe(200);
    const glossaryBody = publicGlossary.body as { items: Array<Record<string, unknown>> };
    expect(glossaryBody.items.length).toBeGreaterThan(0);
    expect('tampil_publik' in glossaryBody.items[0]).toBe(false);

    const dashboardRes = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: { brand: 'brand-nusantara', period: '2026-12', compare: 'true' },
        headers: { 'x-nura-dev-session': 'active', 'x-nura-dev-role': 'user' },
        body: undefined,
      },
      devEnv,
    );
    expect(dashboardRes.status).toBe(200);
    const dashBody = dashboardRes.body as {
      isDevelopmentPreview: boolean;
      dataSource: string;
      summary: { revenue: number; roasGabungan: number };
    };
    expect(dashBody.isDevelopmentPreview).toBe(true);
    expect(dashBody.dataSource).toBe('development_fixtures');
    expect(dashBody.summary.revenue).toBe(150_000_000);
    expect(dashBody.summary.roasGabungan).toBe(11.54);

    const usersAsUser = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/users',
        query: {},
        headers: { 'x-nura-dev-session': 'active', 'x-nura-dev-role': 'user' },
        body: undefined,
      },
      devEnv,
    );
    expect(usersAsUser.status).toBe(403);

    const usersAsAdmin = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/users',
        query: {},
        headers: { 'x-nura-dev-session': 'active', 'x-nura-dev-role': 'superadmin' },
        body: undefined,
      },
      devEnv,
    );
    expect(usersAsAdmin.status).toBe(200);
  });
});
