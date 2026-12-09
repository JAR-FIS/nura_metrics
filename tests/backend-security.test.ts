import { describe, expect, it } from 'vitest';
import { loadServerConfig } from '../netlify/functions/_lib/config';
import { handleApiRequest } from '../netlify/functions/_lib/router';

describe('backend fail-closed production security & RBAC', () => {
  it('never enables development preview mode in production even when env vars are missing', () => {
    const cfg = loadServerConfig({ NODE_ENV: 'production' });
    expect(cfg.isProduction).toBe(true);
    expect(cfg.isConfigured).toBe(false);
    expect(cfg.isDevelopmentPreviewAllowed).toBe(false);
  });

  it('fails closed with 503 in production when configuration is missing, ignoring forged dev headers', async () => {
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
    expect(res.status).toBe(503);
  });

  it('fails closed with 401 on protected endpoints in configured production without real auth', async () => {
    const prodEnv = {
      NODE_ENV: 'production',
      GOOGLE_SERVICE_ACCOUNT_EMAIL: 'svc@prod-project.iam.gserviceaccount.com',
      GOOGLE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nabcdef123456\n-----END PRIVATE KEY-----',
      SPREADSHEET_ID: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
      JWT_SECRET: 'a_very_long_and_random_jwt_signing_secret_value_for_test_only',
      APP_ORIGIN: 'https://nurametrics.netlify.app',
    };

    const res = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: {},
        headers: {
          'x-nura-dev-session': 'active',
          'x-nura-dev-role': 'superadmin',
        },
        body: undefined,
      },
      prodEnv,
    );
    expect(res.status).toBe(401);
  });

  it('serves explicitly labeled development fixtures in non-production preview and enforces superadmin RBAC', async () => {
    const devEnv = { NODE_ENV: 'development' };

    // Unauthenticated request to /api/dashboard must fail with 401
    const unauth = await handleApiRequest(
      { method: 'GET', path: '/api/dashboard', query: {}, headers: {}, body: undefined },
      devEnv,
    );
    expect(unauth.status).toBe(401);

    // Public glossary works without auth and filters to public terms only
    const publicGlossary = await handleApiRequest(
      { method: 'GET', path: '/api/public/glossary', query: {}, headers: {}, body: undefined },
      devEnv,
    );
    expect(publicGlossary.status).toBe(200);
    const glossaryBody = publicGlossary.body as { items: Array<{ tampil_publik: boolean }> };
    expect(glossaryBody.items.every((item) => item.tampil_publik)).toBe(true);

    // Dashboard preview in dev mode returns explicit development fixture markers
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

    // Non-superadmin hitting /api/users gets 403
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

    // Superadmin hitting /api/users gets 200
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
