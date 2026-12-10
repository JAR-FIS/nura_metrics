import type {
  BrandRecord,
  CategoryRecord,
  DashboardPreviewResponse,
  GlossaryItem,
  OptionRecord,
  PublicGlossaryItem,
  PublicUserSummary,
  RuntimeStatusResponse,
  SessionUser,
  UserRole,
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

    if (response.status === 401 && options.notifyOnUnauthorized !== false) {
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
};
