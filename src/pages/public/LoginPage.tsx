import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Eye,
  EyeOff,
  FlaskConical,
  Info,
  Lock,
  ShieldCheck,
  User,
  UserCircle,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { loginFormSchema, type LoginFormValues } from '@shared/schemas';
import { NuraLogo } from '@/components/brand/NuraLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/features/auth/AuthContext';
import { ApiError } from '@/lib/api';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    isAuthenticated,
    isDevelopmentPreview,
    sessionExpired,
    clearSessionExpired,
    signInWithForm,
    enterDevPreview,
  } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const redirectTo =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from?: string }).from?.startsWith('/app')
      ? (location.state as { from: string }).from
      : '/app';

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.wajib_ganti_password ? '/app/profil' : redirectTo, { replace: true });
    }
  }, [isAuthenticated, user, navigate, redirectTo]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  const translateLoginError = (error: unknown): string => {
    if (error instanceof ApiError) {
      if (error.code === 'INVALID_CREDENTIALS' || error.status === 401) {
        return t('login.invalidCredentials');
      }
      if (error.code === 'RATE_LIMITED' || error.status === 429) {
        return t('login.rateLimited');
      }
      if (error.code === 'FORBIDDEN_ORIGIN' || error.status === 403) {
        return t('login.forbiddenOrigin');
      }
      if (error.status === 503 || error.code?.startsWith('SHEETS_')) {
        return t('login.serviceUnavailable');
      }
      if (error.status === 501) {
        return t('login.productionDisabled');
      }
      return error.message;
    }
    return error instanceof Error ? error.message : t('common.errorDescription');
  };

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    clearSessionExpired();
    try {
      const signedInUser = await signInWithForm(values);
      navigate(signedInUser.wajib_ganti_password ? '/app/profil' : redirectTo, {
        replace: true,
      });
    } catch (error) {
      setServerError(translateLoginError(error));
    }
  };

  const handlePreviewEnter = async (role: 'superadmin' | 'user') => {
    setServerError(null);
    clearSessionExpired();
    try {
      await enterDevPreview(role);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(translateLoginError(error));
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md flex-col justify-center px-6 py-12">
      <Card className="rounded-xl border-border/80 shadow-sm">
        <CardHeader className="space-y-4 pb-4">
          <div className="flex items-center justify-between gap-2">
            <NuraLogo />
            <span className="inline-flex items-center rounded-full border border-primary/20 bg-info-container px-2.5 py-0.5 text-[11px] font-semibold text-on-info-container">
              {t('login.internalBadge')}
            </span>
          </div>
          <div className="space-y-1">
            <CardTitle className="font-display text-2xl font-bold tracking-tight">
              {t('login.title')}
            </CardTitle>
            <CardDescription>{t('login.subtitle')}</CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {sessionExpired && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-DEFAULT border border-warning/40 bg-warning-container p-3 text-xs text-on-warning-container"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <span>{t('login.sessionExpired')}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="login-username">{t('login.usernameLabel')}</Label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="login-username"
                  autoComplete="username"
                  placeholder={t('login.usernamePlaceholder')}
                  aria-invalid={Boolean(errors.username)}
                  disabled={isSubmitting}
                  className="pl-9"
                  {...register('username')}
                />
              </div>
              {errors.username?.message && (
                <p className="text-xs text-error" role="alert">
                  {t(errors.username.message)}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">{t('login.passwordLabel')}</Label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder={t('login.passwordPlaceholder')}
                  aria-invalid={Boolean(errors.password)}
                  disabled={isSubmitting}
                  className="pl-9 pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t('accounts.hidePassword') : t('accounts.showPassword')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password?.message && (
                <p className="text-xs text-error" role="alert">
                  {t(errors.password.message)}
                </p>
              )}
            </div>

            {serverError && (
              <div
                className="flex items-start gap-2 rounded-DEFAULT border border-error/30 bg-error-container p-3 text-xs text-on-error-container"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? t('login.submittingButton') : t('login.submitButton')}
            </Button>
          </form>

          {/* Tonal info-container internal notice */}
          <div className="flex items-start gap-2.5 rounded-DEFAULT border border-primary/15 bg-info-container p-3.5 text-xs leading-relaxed text-on-info-container">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>{t('login.noSelfRegister')}</p>
          </div>

          {/* Strictly isolated non-production fixture preview (never shown in live mode or production) */}
          {isDevelopmentPreview && (
            <>
              <Separator />
              <div className="space-y-3 rounded-DEFAULT border border-warning/30 bg-warning-container p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-on-warning-container">
                  <FlaskConical className="h-4 w-4 shrink-0 text-warning" />
                  <span>{t('login.devPreviewTitle')}</span>
                </div>
                <p className="text-xs leading-relaxed text-on-warning-container/90">
                  {t('login.devPreviewDesc')}
                </p>
                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => void handlePreviewEnter('superadmin')}
                    className="w-full justify-start"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{t('login.enterAsSuperadmin')}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handlePreviewEnter('user')}
                    className="w-full justify-start"
                  >
                    <UserCircle className="h-4 w-4" />
                    <span>{t('login.enterAsUser')}</span>
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
