import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { changePasswordSchema, type ChangePasswordValues } from '@shared/schemas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/AuthContext';

export function ProfilePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [validated, setValidated] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = () => {
    setValidated(true);
    reset();
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">{t('pages.profileTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('pages.profileSubtitle')}</p>
      </div>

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
          <CardDescription>{t('pages.phaseNoticeBanner')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="current-password">{t('pages.currentPassword')}</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                {...register('currentPassword')}
              />
              {errors.currentPassword?.message && (
                <p className="text-xs text-negative">{t(errors.currentPassword.message)}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-password">{t('pages.newPassword')}</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                {...register('newPassword')}
              />
              {errors.newPassword?.message && (
                <p className="text-xs text-negative">{t(errors.newPassword.message)}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">{t('pages.confirmPassword')}</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword?.message && (
                <p className="text-xs text-negative">{t(errors.confirmPassword.message)}</p>
              )}
            </div>

            {validated && (
              <div className="flex items-start gap-2 rounded-md border border-positive/30 bg-positive-surface p-3 text-xs text-positive">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{t('pages.passwordValidatedNotice')}</span>
              </div>
            )}

            <Button type="submit">{t('common.save')}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
