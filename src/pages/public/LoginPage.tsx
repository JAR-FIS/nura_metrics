import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, FlaskConical, ShieldCheck, UserCircle } from 'lucide-react';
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
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md flex-col justify-center px-4 py-12">
      <Card>
        <CardHeader className="space-y-3">
          <NuraLogo />
          <div className="space-y-1">
            <CardTitle className="text-xl">{t('login.title')}</CardTitle>
            <CardDescription>{t('login.subtitle')}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {sessionExpired && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning-surface p-3 text-xs text-warning"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('login.sessionExpired')}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="login-username">{t('login.usernameLabel')}</Label>
              <Input
                id="login-username"
                autoComplete="username"
                placeholder={t('login.usernamePlaceholder')}
                aria-invalid={Boolean(errors.username)}
                disabled={isSubmitting}
                {...register('username')}
              />
              {errors.username?.message && (
                <p className="text-xs text-negative" role="alert">
                  {t(errors.username.message)}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">{t('login.passwordLabel')}</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder={t('login.passwordPlaceholder')}
                aria-invalid={Boolean(errors.password)}
                disabled={isSubmitting}
                {...register('password')}
              />
              {errors.password?.message && (
                <p className="text-xs text-negative" role="alert">
                  {t(errors.password.message)}
                </p>
              )}
            </div>

            {serverError && (
              <div
                className="rounded-md border border-negative/30 bg-negative-surface p-3 text-xs text-negative"
                role="alert"
              >
                {serverError}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? t('login.submittingButton') : t('login.submitButton')}
            </Button>
          </form>

          <p className="text-xs leading-relaxed text-muted-foreground">{t('login.noSelfRegister')}</p>

          {/* Strictly isolated non-production fixture preview (never shown in live mode or production) */}
          {isDevelopmentPreview && (
            <>
              <Separator />
              <div className="space-y-3 rounded-md border border-warning/30 bg-warning-surface p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-warning">
                  <FlaskConical className="h-4 w-4 shrink-0" />
                  <span>{t('login.devPreviewTitle')}</span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{t('login.devPreviewDesc')}</p>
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
