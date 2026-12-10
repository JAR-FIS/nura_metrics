import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { RuntimeStatusResponse, SessionUser, UserRole } from '@shared/types';
import {
  apiClient,
  getDevPreviewHeaderState,
  setDevPreviewHeaderState,
  setUnauthorizedHandler,
} from '@/lib/api';

interface AuthContextValue {
  user: SessionUser | null;
  runtimeStatus: RuntimeStatusResponse | null;
  isInitializing: boolean;
  isAuthenticated: boolean;
  isDevelopmentPreview: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  signInWithForm: (credentials: { username: string; password: string }) => Promise<SessionUser>;
  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<SessionUser>;
  enterDevPreview: (role: UserRole) => Promise<SessionUser>;
  switchDevPreviewRole: (role: UserRole) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  // Automatically clear authenticated UI state when any protected API call returns 401
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser((prev) => {
        if (prev) {
          setSessionExpired(true);
        }
        return null;
      });
      setDevPreviewHeaderState({ active: false, role: 'superadmin' });
      queryClient.clear();
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const status = await apiClient.getHealth().catch(() => null);
        if (!active) return;
        setRuntimeStatus(status);

        // In live Google Sheets mode, ensure dev preview headers are strictly disabled
        if (!status?.isDevelopmentPreview || status?.dataSource === 'google_sheets') {
          setDevPreviewHeaderState({ active: false, role: 'superadmin' });
        }

        // In isolated non-production fixture mode, do not probe /api/auth/me before user clicks preview
        if (status?.isDevelopmentPreview && !getDevPreviewHeaderState().active) {
          setUser(null);
          return;
        }

        try {
          const me = await apiClient.getMe();
          if (active && me.user) {
            setUser(me.user);
            setSessionExpired(false);
          }
        } catch {
          if (active) setUser(null);
        }
      } finally {
        if (active) setIsInitializing(false);
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const signInWithForm = useCallback(
    async (credentials: { username: string; password: string }) => {
      const isFixtureMode =
        Boolean(runtimeStatus?.isDevelopmentPreview) &&
        !runtimeStatus?.isProduction &&
        runtimeStatus?.dataSource === 'development_fixtures';

      if (isFixtureMode) {
        setDevPreviewHeaderState({ active: true, role: 'superadmin' });
      } else {
        setDevPreviewHeaderState({ active: false, role: 'superadmin' });
      }

      const res = await apiClient.login(credentials);
      setSessionExpired(false);
      setUser(res.user);
      await queryClient.invalidateQueries();
      return res.user;
    },
    [queryClient, runtimeStatus],
  );

  const changePassword = useCallback(
    async (payload: {
      currentPassword: string;
      newPassword: string;
      confirmPassword: string;
    }) => {
      const res = await apiClient.changePassword(payload);
      setUser(res.user);
      await queryClient.invalidateQueries();
      return res.user;
    },
    [queryClient],
  );

  const enterDevPreview = useCallback(
    async (role: UserRole) => {
      if (
        !runtimeStatus?.isDevelopmentPreview ||
        runtimeStatus.isProduction ||
        runtimeStatus.dataSource === 'google_sheets'
      ) {
        throw new Error('Development preview mode is unavailable in live mode.');
      }
      setDevPreviewHeaderState({ active: true, role });
      const res = await apiClient.getMe();
      setSessionExpired(false);
      setUser(res.user);
      await queryClient.invalidateQueries();
      return res.user;
    },
    [queryClient, runtimeStatus],
  );

  const switchDevPreviewRole = useCallback(
    async (role: UserRole) => {
      if (
        !runtimeStatus?.isDevelopmentPreview ||
        runtimeStatus.isProduction ||
        runtimeStatus.dataSource === 'google_sheets'
      ) {
        return;
      }
      setDevPreviewHeaderState({ active: true, role });
      const res = await apiClient.getMe();
      setUser(res.user);
      await queryClient.invalidateQueries();
    },
    [queryClient, runtimeStatus],
  );

  const signOut = useCallback(async () => {
    try {
      await apiClient.logout();
    } catch {
      // Clear local session state even if network fails
    } finally {
      setDevPreviewHeaderState({ active: false, role: 'superadmin' });
      setUser(null);
      setSessionExpired(false);
      queryClient.clear();
    }
  }, [queryClient]);

  const isDevelopmentPreview = Boolean(
    runtimeStatus?.isDevelopmentPreview &&
      !runtimeStatus.isProduction &&
      runtimeStatus.dataSource === 'development_fixtures',
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      runtimeStatus,
      isInitializing,
      isAuthenticated: Boolean(user),
      isDevelopmentPreview,
      sessionExpired,
      clearSessionExpired,
      signInWithForm,
      changePassword,
      enterDevPreview,
      switchDevPreviewRole,
      signOut,
    }),
    [
      user,
      runtimeStatus,
      isInitializing,
      isDevelopmentPreview,
      sessionExpired,
      clearSessionExpired,
      signInWithForm,
      changePassword,
      enterDevPreview,
      switchDevPreviewRole,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
