import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BCRYPT_MAX_UTF8_BYTES, getUtf8ByteLength } from '@shared/schemas';
import type { PublicUserSummary } from '@shared/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ResetPasswordDialogProps {
  targetUser: PublicUserSummary | null;
  isSubmitting: boolean;
  serverError: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (temporaryPassword: string) => void;
}

export function ResetPasswordDialog({
  targetUser,
  isSubmitting,
  serverError,
  onOpenChange,
  onSubmit,
}: ResetPasswordDialogProps) {
  const { t } = useTranslation();
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  useEffect(() => {
    if (!targetUser) return;
    setTemporaryPassword('');
    setShowPassword(false);
    setFieldError(null);
  }, [targetUser]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (temporaryPassword.length < 10) {
      setFieldError(t('validation.passwordMin10'));
      return;
    }
    if (getUtf8ByteLength(temporaryPassword) > BCRYPT_MAX_UTF8_BYTES) {
      setFieldError(t('validation.passwordMaxBytes'));
      return;
    }

    setFieldError(null);
    onSubmit(temporaryPassword);
  };

  return (
    <Dialog open={Boolean(targetUser)} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('accounts.resetDialogTitle')}</DialogTitle>
          <DialogDescription>
            {t('accounts.resetDialogDesc', {
              name: targetUser?.nama ?? '',
              username: targetUser?.username ?? '',
            })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-negative/30 bg-negative-muted px-3.5 py-2.5 text-sm text-negative"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="reset-temp-password-input">{t('accounts.newTempPasswordLabel')}</Label>
            <div className="relative">
              <Input
                id="reset-temp-password-input"
                type={showPassword ? 'text' : 'password'}
                value={temporaryPassword}
                onChange={(e) => {
                  setTemporaryPassword(e.target.value);
                  if (fieldError) setFieldError(null);
                }}
                placeholder={t('accounts.tempPasswordPlaceholder')}
                autoComplete="new-password"
                disabled={isSubmitting}
                autoFocus
                className="pr-10"
                aria-invalid={Boolean(fieldError)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t('accounts.hidePassword') : t('accounts.showPassword')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">{t('accounts.tempPasswordHint')}</p>
            {fieldError && <p className="text-xs text-negative">{fieldError}</p>}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="destructive" disabled={isSubmitting}>
              {isSubmitting ? t('pages.savingButton') : t('accounts.confirmResetButton')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
