import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { changePasswordSchema, type ChangePasswordValues } from '@shared/schemas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/AuthContext';
import { ApiError } from '@/lib/api';

export function ProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, changePassword } = useAuth();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const mustChangePassword = Boolean(user?.wajib_ganti_password);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ChangePasswordValues) => {
    setSuccessMessage(null);
    setServerError(null);
    const wasForced = mustChangePassword;
    try {
      await changePassword(values);
      reset();
      setSuccessMessage(t('pages.passwordUpdatedSuccess'));
      if (wasForced) {
        navigate('/app', { replace: true });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'INVALID_CURRENT_PASSWORD') {
          setServerError(t('pages.passwordWrongCurrent'));
          return;
        }
        if (error.code === 'FIXTURE_MODE_READONLY' || error.status === 501) {
          setServerError(t('pages.passwordFixtureReadonly'));
          return;
        }
        if (error.code === 'FORBIDDEN_ORIGIN' || error.status === 403) {
          setServerError(t('login.forbiddenOrigin'));
          return;
        }
        if (error.status === 503 || error.code?.startsWith('SHEETS_')) {
          setServerError(t('login.serviceUnavailable'));
          return;
        }
        setServerError(error.message);
        return;
      }
      setServerError(error instanceof Error ? error.message : t('common.errorDescription'));
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">{t('pages.profileTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('pages.profileSubtitle')}</p>
      </div>

      {mustChangePassword && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-surface p-4"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold text-foreground">{t('pages.forcedPasswordTitle')}</p>
            <p className="text-muted-foreground">{t('pages.forcedPasswordDesc')}</p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{user?.nama}</CardTitle>
          <CardDescription>
            @{user?.username} ·{' '}
            {user?.role === 'superadmin' ? t('devBanner.superadminRole') : t('devBanner.userRole')}
          </CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('pages.changePasswordHeading')}</CardTitle>
          <CardDescription>{t('pages.changePasswordDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="current-password">{t('pages.currentPassword')}</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.currentPassword)}
                disabled={isSubmitting}
                {...register('currentPassword')}
              />
              {errors.currentPassword?.message && (
                <p className="text-xs text-negative" role="alert">
                  {t(errors.currentPassword.message)}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-password">{t('pages.newPassword')}</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.newPassword)}
                disabled={isSubmitting}
                {...register('newPassword')}
              />
              {errors.newPassword?.message && (
                <p className="text-xs text-negative" role="alert">
                  {t(errors.newPassword.message)}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">{t('pages.confirmPassword')}</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.confirmPassword)}
                disabled={isSubmitting}
                {...register('confirmPassword')}
              />
              {errors.confirmPassword?.message && (
                <p className="text-xs text-negative" role="alert">
                  {t(errors.confirmPassword.message)}
                </p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                className="rounded-md border border-negative/30 bg-negative-surface p-3 text-xs text-negative"
              >
                {serverError}
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-positive/30 bg-positive-surface p-3 text-xs text-positive"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{successMessage}</span>
              </div>
            )}

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('pages.savingButton') : t('common.save')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
