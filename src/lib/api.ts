import type {
  BrandRecord,
  CategoryRecord,
  DashboardPreviewResponse,
  GlossaryItem,
  OptionRecord,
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

export function setDevPreviewHeaderState(next: DevPreviewHeaderState): void {
  devPreviewState = next;
}

export function getDevPreviewHeaderState(): DevPreviewHeaderState {
  return devPreviewState;
}

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  // Only sent during explicit non-production development preview sessions.
  // The server strictly ignores these headers in production runtimes.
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
      (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `HTTP ${response.status}`);
    throw new ApiError(message, response.status, data);
  }

  return data as T;
}

export const apiClient = {
  getHealth(): Promise<RuntimeStatusResponse> {
    return requestJson<RuntimeStatusResponse>('/api/health');
  },

  getPublicGlossary(): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    items: GlossaryItem[];
  }> {
    return requestJson('/api/public/glossary');
  },

  getInternalGlossary(): Promise<{
    isDevelopmentPreview: boolean;
    dataSource: string;
    items: GlossaryItem[];
  }> {
    return requestJson('/api/glossary');
  },

  getMe(): Promise<{ isDevelopmentPreview: boolean; user: SessionUser }> {
    return requestJson('/api/auth/me');
  },

  login(payload: { username: string; password: string }): Promise<{
    isDevelopmentPreview?: boolean;
    user: SessionUser;
  }> {
    return requestJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return requestJson('/api/auth/logout', { method: 'POST' });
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

  getUsers(): Promise<{
    isDevelopmentPreview: boolean;
    phaseNotice: string;
    users: Array<{
      id: string;
      username: string;
      nama: string;
      role: UserRole;
      aktif: boolean;
    }>;
  }> {
    return requestJson('/api/users');
  },
};
