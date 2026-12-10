import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from './AuthContext';

export function ProtectedRoute() {
  const { isAuthenticated, isInitializing, user } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/masuk" replace state={{ from: location.pathname }} />;
  }

  // AUTH-03: Enforce forced password change before opening any other app route
  if (user?.wajib_ganti_password && location.pathname !== '/app/profil') {
    return <Navigate to="/app/profil" replace />;
  }

  return <Outlet />;
}

export function SuperadminRoute() {
  const { user } = useAuth();
  const { t } = useTranslation();

  if (user?.role !== 'superadmin') {
    return (
      <div className="mx-auto max-w-xl py-12">
        <Card>
          <CardContent className="flex flex-col items-start gap-4 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-negative-surface text-negative">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-foreground">{t('pages.restrictedTitle')}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{t('pages.restrictedDesc')}</p>
            </div>
            <Button asChild variant="outline">
              <Link to="/app">{t('pages.backToDashboard')}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <Outlet />;
}
