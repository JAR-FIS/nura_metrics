import type {
  BrandRecord,
  CategoryRecord,
  DashboardPreviewResponse,
  EntryFilterParams,
  EntryListSummary,
  EntryWithMetrics,
  GlossaryItem,
  GlossaryLiveExamples,
  LiveDashboardResponse,
  Mon04Warning,
  MonthlyFilterParams,
  MonthlyRecapWithMetrics,
  OptionRecord,
  PublicGlossaryItem,
  PublicUserSummary,
  RuntimeStatusResponse,
  SessionUser,
  UserRole,
  WorkspaceResetPreview,
  WorkspaceResetResult,
} from '@shared/types';

export interface DevPreviewHeaderState {
  active: boolean;
  role: UserRole;
}

let devPreviewState: DevPreviewHeaderState = {
  active: false,
  role: 'superadmin',
};

let unauthorizedHandler: (() => void) | null = null;

export function setDevPreviewHeaderState(next: DevPreviewHeaderState): void {
  devPreviewState = next;
}

export function getDevPreviewHeaderState(): DevPreviewHeaderState {
  return devPreviewState;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  payload: unknown;

  constructor(message: string, status: number, payload?: unknown, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  options: { notifyOnUnauthorized?: boolean } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  // Only sent when explicitly in isolated non-production fixture preview mode.
  // Live Google Sheets mode actively rejects these headers with 403.
  if (devPreviewState.active) {
    headers.set('X-Nura-Dev-Session', 'active');
    headers.set('X-Nura-Dev-Role', devPreviewState.role);
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `HTTP ${response.status}`;
    const code =
      data && typeof data === 'object' && 'code' in data && typeof data.code === 'string'
        ? data.code
        : undefined;

    if (
      response.status === 401 &&
      options.notifyOnUnauthorized !== false &&
      code !== 'INVALID_PASSWORD'
    ) {
      unauthorizedHandler?.();
    }

    throw new ApiError(message, response.status, data, code);
  }

  return data as T;
}

export const apiClient = {
  getHealth(): Promise<RuntimeStatusResponse> {
    return requestJson<RuntimeStatusResponse>('/api/health', {}, { notifyOnUnauthorized: false });
  },

  getPublicGlossary(): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    items: PublicGlossaryItem[];
  }> {
    return requestJson('/api/public/glossary', {}, { notifyOnUnauthorized: false });
  },

  getInternalGlossary(): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    items: GlossaryItem[];
    liveExamples: GlossaryLiveExamples | null;
  }> {
    return requestJson('/api/glossary');
  },

  getMe(): Promise<{ isDevelopmentPreview: boolean; user: SessionUser }> {
    return requestJson('/api/auth/me', {}, { notifyOnUnauthorized: false });
  },

  login(payload: { username: string; password: string }): Promise<{
    isDevelopmentPreview?: boolean;
    user: SessionUser;
  }> {
    return requestJson(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { notifyOnUnauthorized: false },
    );
  },

  logout(): Promise<{ ok: boolean }> {
    return requestJson('/api/auth/logout', { method: 'POST' }, { notifyOnUnauthorized: false });
  },

  changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ ok: boolean; user: SessionUser }> {
    return requestJson('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMeta(): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    brands: BrandRecord[];
    categories: CategoryRecord[];
    options: OptionRecord[];
  }> {
    return requestJson('/api/meta');
  },

  getDashboardPreview(params: {
    brand: string;
    period: string;
    compare: boolean;
  }): Promise<DashboardPreviewResponse> {
    const qs = new URLSearchParams({
      brand: params.brand,
      period: params.period,
      compare: String(params.compare),
    });
    return requestJson(`/api/dashboard?${qs.toString()}`);
  },

  getLiveDashboard(params: {
    brand: string;
    from: string;
    to: string;
    compare: boolean;
  }): Promise<LiveDashboardResponse> {
    const qs = new URLSearchParams({
      brand: params.brand,
      from: params.from,
      to: params.to,
      compare: String(params.compare),
    });
    return requestJson(`/api/dashboard?${qs.toString()}`);
  },

  getBrands(): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    brands: BrandRecord[];
  }> {
    return requestJson('/api/brands');
  },

  createBrand(payload: { nama: string; margin: number }): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    brand: BrandRecord;
  }> {
    return requestJson('/api/brands', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateBrand(
    id: string,
    payload: {
      nama?: string;
      margin?: number;
      aktif?: boolean;
      expectedUpdatedAt: string;
    },
  ): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    brand: BrandRecord;
  }> {
    return requestJson(`/api/brands/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getUsers(): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    users: PublicUserSummary[];
  }> {
    return requestJson('/api/users');
  },

  createUser(payload: {
    nama: string;
    username: string;
    role: UserRole;
    temporaryPassword: string;
  }): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    user: PublicUserSummary;
  }> {
    return requestJson('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateUserStatus(
    id: string,
    payload: { aktif: boolean; expectedAktif?: boolean },
  ): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    user: PublicUserSummary;
    revokedSessions: number;
  }> {
    return requestJson(`/api/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  resetUserPassword(
    id: string,
    payload: { temporaryPassword: string },
  ): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    ok: boolean;
    user: PublicUserSummary;
    revokedSessions: number;
  }> {
    return requestJson(`/api/users/${encodeURIComponent(id)}/reset`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getEntries(params: EntryFilterParams = {}): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    entries: EntryWithMetrics[];
    summary: EntryListSummary;
  }> {
    const qs = new URLSearchParams();
    if (params.brandId && params.brandId !== 'all') qs.set('brandId', params.brandId);
    if (params.month) qs.set('month', params.month);
    if (params.tipe && params.tipe !== 'all') qs.set('tipe', params.tipe);
    if (params.tujuan && params.tujuan !== 'all') qs.set('tujuan', params.tujuan);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    const queryStr = qs.toString();
    return requestJson(`/api/entries${queryStr ? `?${queryStr}` : ''}`);
  },

  getEntry(id: string): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    return requestJson(`/api/entries/${encodeURIComponent(id)}`);
  },

  createEntry(payload: {
    brand_id: string;
    tipe: string;
    nama: string;
    tujuan: string[];
    catatan?: string;
    tanggal_mulai: string;
    tanggal_selesai: string;
    revenue: number;
    jumlah_order: number;
    costs: Array<{ kategori_id: string; nominal: number }>;
  }): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    return requestJson('/api/entries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateEntry(
    id: string,
    payload: {
      brand_id: string;
      tipe: string;
      nama: string;
      tujuan: string[];
      catatan?: string;
      tanggal_mulai: string;
      tanggal_selesai: string;
      revenue: number;
      jumlah_order: number;
      costs: Array<{ kategori_id: string; nominal: number }>;
      expectedUpdatedAt: string;
    },
  ): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    return requestJson(`/api/entries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteEntry(
    id: string,
    payload?: { expectedUpdatedAt?: string },
  ): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    ok: boolean;
    id: string;
    deletedCostRows: number;
  }> {
    return requestJson(`/api/entries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: payload ? JSON.stringify(payload) : undefined,
    });
  },

  getMonthlyRecaps(params: MonthlyFilterParams = {}): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    recaps: MonthlyRecapWithMetrics[];
  }> {
    const qs = new URLSearchParams();
    if (params.brandId && params.brandId !== 'all') qs.set('brandId', params.brandId);
    if (params.month) qs.set('month', params.month);
    if (params.year) qs.set('year', params.year);
    const queryStr = qs.toString();
    return requestJson(`/api/monthly${queryStr ? `?${queryStr}` : ''}`);
  },

  getMonthlyRecap(id: string): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    return requestJson(`/api/monthly/${encodeURIComponent(id)}`);
  },

  createMonthlyRecap(payload: {
    brand_id: string;
    bulan: string;
    total_revenue: number;
    total_order: number;
    biaya_ads_alwayson: number;
    catatan?: string;
  }): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    return requestJson('/api/monthly', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMonthlyRecap(
    id: string,
    payload: {
      total_revenue: number;
      total_order: number;
      biaya_ads_alwayson: number;
      catatan?: string;
      expectedUpdatedAt: string;
    },
  ): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    return requestJson(`/api/monthly/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteMonthlyRecap(
    id: string,
    payload?: { expectedUpdatedAt?: string },
  ): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    ok: boolean;
    id: string;
  }> {
    return requestJson(`/api/monthly/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: payload ? JSON.stringify(payload) : undefined,
    });
  },

  getWorkspaceResetPreview(): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    preview: WorkspaceResetPreview;
  }> {
    return requestJson('/api/admin/workspace-reset/preview');
  },

  executeWorkspaceReset(payload: {
    password: string;
    confirmationPhrase: string;
  }): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    result: WorkspaceResetResult;
  }> {
    return requestJson('/api/admin/workspace-reset', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
