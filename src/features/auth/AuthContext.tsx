import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { RuntimeStatusResponse, SessionUser, UserRole } from '@shared/types';
import { apiClient, getDevPreviewHeaderState, setDevPreviewHeaderState } from '@/lib/api';

interface AuthContextValue {
  user: SessionUser | null;
  runtimeStatus: RuntimeStatusResponse | null;
  isInitializing: boolean;
  isAuthenticated: boolean;
  isDevelopmentPreview: boolean;
  signInWithForm: (credentials: { username: string; password: string }) => Promise<SessionUser>;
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

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const status = await apiClient.getHealth().catch(() => null);
        if (!active) return;
        setRuntimeStatus(status);

        if (status?.isDevelopmentPreview && !getDevPreviewHeaderState().active) {
          setUser(null);
          return;
        }

        try {
          const me = await apiClient.getMe();
          if (active && me.user) {
            setUser(me.user);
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
      if (runtimeStatus?.isDevelopmentPreview && !runtimeStatus.isProduction) {
        setDevPreviewHeaderState({ active: true, role: 'superadmin' });
      }
      const res = await apiClient.login(credentials);
      setUser(res.user);
      await queryClient.invalidateQueries();
      return res.user;
    },
    [queryClient, runtimeStatus],
  );

  const enterDevPreview = useCallback(
    async (role: UserRole) => {
      if (!runtimeStatus?.isDevelopmentPreview || runtimeStatus.isProduction) {
        throw new Error('Development preview mode is unavailable in production.');
      }
      setDevPreviewHeaderState({ active: true, role });
      const res = await apiClient.getMe();
      setUser(res.user);
      await queryClient.invalidateQueries();
      return res.user;
    },
    [queryClient, runtimeStatus],
  );

  const switchDevPreviewRole = useCallback(
    async (role: UserRole) => {
      if (!runtimeStatus?.isDevelopmentPreview || runtimeStatus.isProduction) {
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
      queryClient.clear();
    }
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      runtimeStatus,
      isInitializing,
      isAuthenticated: Boolean(user),
      isDevelopmentPreview: Boolean(runtimeStatus?.isDevelopmentPreview && !runtimeStatus.isProduction),
      signInWithForm,
      enterDevPreview,
      switchDevPreviewRole,
      signOut,
    }),
    [user, runtimeStatus, isInitializing, signInWithForm, enterDevPreview, switchDevPreviewRole, signOut],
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
