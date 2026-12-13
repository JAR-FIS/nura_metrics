import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { changePasswordSchema, type ChangePasswordValues } from '@shared/schemas';
import { StickyBreadcrumbBar } from '@/components/layout/StickyBreadcrumbBar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/AuthContext';
import { ApiError } from '@/lib/api';

export function ProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, changePassword } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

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
    setServerError(null);
    const wasForced = mustChangePassword;
    try {
      await changePassword(values);
      reset();
      toast.success(t('pages.passwordUpdatedSuccess'));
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
    <div>
      {!mustChangePassword && (
        <StickyBreadcrumbBar
          backTo="/app"
          items={[
            { label: t('nav.dashboard'), to: '/app' },
            { label: t('nav.profile') },
          ]}
        />
      )}

      <div className="mx-auto max-w-xl space-y-6 lg:space-y-7">
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
          {t('pages.profileTitle')}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t('pages.profileSubtitle')}
        </p>
      </div>

      {mustChangePassword && (
        <div
          role="alert"
          className="flex items-start gap-3.5 rounded-lg border border-warning/35 bg-warning-container p-4 text-on-warning-container shadow-xs"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-warning/25 bg-surface/80 text-warning">
            <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="space-y-1 text-sm">
            <p className="font-display font-semibold text-on-warning-container">
              {t('pages.forcedPasswordTitle')}
            </p>
            <p className="text-xs leading-relaxed text-on-warning-container/90">
              {t('pages.forcedPasswordDesc')}
            </p>
          </div>
        </div>
      )}

      <Card className="rounded-xl border-border/80 bg-surface shadow-sm">
        <CardContent className="p-6 lg:p-8 space-y-6">
          {/* User Identity Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-surface-low p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/20 bg-info-container text-primary">
                {user?.role === 'superadmin' ? (
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <User className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-display text-base font-semibold text-foreground truncate">
                  {user?.nama}
                </p>
                <p className="font-mono text-xs text-muted-foreground truncate">
                  @{user?.username}
                </p>
              </div>
            </div>
            <span
              className={
                user?.role === 'superadmin'
                  ? 'inline-flex items-center rounded-full border border-primary/20 bg-info-container px-2.5 py-0.5 text-xs font-medium text-on-info-container'
                  : 'inline-flex items-center rounded-full border border-primary/15 bg-secondary-container px-2.5 py-0.5 text-xs font-medium text-on-secondary-container'
              }
            >
              {user?.role === 'superadmin'
                ? t('devBanner.superadminRole')
                : t('devBanner.userRole')}
            </span>
          </div>

          {/* Change Password Section */}
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                <KeyRound className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <h3 className="font-display text-base font-semibold text-foreground">
                  {t('pages.changePasswordHeading')}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('pages.changePasswordDesc')}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="current-password">{t('pages.currentPassword')}</Label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="current-password"
                    type={showCurrent ? 'text' : 'password'}
                    autoComplete="current-password"
                    aria-invalid={Boolean(errors.currentPassword)}
                    disabled={isSubmitting}
                    className="bg-surface-low pl-9 pr-10"
                    {...register('currentPassword')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((prev) => !prev)}
                    aria-label={
                      showCurrent ? t('accounts.hidePassword') : t('accounts.showPassword')
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors motion-interactive hover:text-foreground cursor-pointer"
                    tabIndex={-1}
                  >
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.currentPassword?.message && (
                  <p className="text-xs text-error" role="alert">
                    {t(errors.currentPassword.message)}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">{t('pages.newPassword')}</Label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="new-password"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    aria-invalid={Boolean(errors.newPassword)}
                    disabled={isSubmitting}
                    className="bg-surface-low pl-9 pr-10"
                    {...register('newPassword')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((prev) => !prev)}
                    aria-label={showNew ? t('accounts.hidePassword') : t('accounts.showPassword')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors motion-interactive hover:text-foreground cursor-pointer"
                    tabIndex={-1}
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.newPassword?.message && (
                  <p className="text-xs text-error" role="alert">
                    {t(errors.newPassword.message)}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">{t('pages.confirmPassword')}</Label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    aria-invalid={Boolean(errors.confirmPassword)}
                    disabled={isSubmitting}
                    className="bg-surface-low pl-9 pr-10"
                    {...register('confirmPassword')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={
                      showConfirm ? t('accounts.hidePassword') : t('accounts.showPassword')
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors motion-interactive hover:text-foreground cursor-pointer"
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword?.message && (
                  <p className="text-xs text-error" role="alert">
                    {t(errors.confirmPassword.message)}
                  </p>
                )}
              </div>

              {serverError && (
                <div
                  role="alert"
                  className="rounded-md border border-error/30 bg-error-container p-3 text-xs text-on-error-container"
                >
                  {serverError}
                </div>
              )}

              <div className="pt-2">
                <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
                  {isSubmitting ? t('pages.savingButton') : t('common.save')}
                </Button>
              </div>
            </form>
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
