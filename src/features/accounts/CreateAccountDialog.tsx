import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  BCRYPT_MAX_UTF8_BYTES,
  getUtf8ByteLength,
  normalizeFullName,
  normalizeUsername,
  usernameSchema,
} from '@shared/schemas';
import type { UserRole } from '@shared/types';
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
import { AppSelect } from '@/components/ui/select';

interface CreateAccountDialogProps {
  open: boolean;
  isSubmitting: boolean;
  serverError: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: {
    nama: string;
    username: string;
    role: UserRole;
    temporaryPassword: string;
  }) => void;
}

export function CreateAccountDialog({
  open,
  isSubmitting,
  serverError,
  onOpenChange,
  onSubmit,
}: CreateAccountDialogProps) {
  const { t } = useTranslation();

  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{
    nama?: string;
    username?: string;
    temporaryPassword?: string;
  }>({});

  useEffect(() => {
    if (!open) return;
    setNama('');
    setUsername('');
    setRole('user');
    setTemporaryPassword('');
    setShowPassword(false);
    setErrors({});
  }, [open]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors: {
      nama?: string;
      username?: string;
      temporaryPassword?: string;
    } = {};

    const cleanName = normalizeFullName(nama);
    if (cleanName.length < 2) {
      nextErrors.nama = t('validation.fullNameMin');
    } else if (cleanName.length > 80) {
      nextErrors.nama = t('validation.fullNameMax');
    }

    const cleanUsername = normalizeUsername(username);
    const parsedUsername = usernameSchema.safeParse(cleanUsername);
    if (!parsedUsername.success) {
      const key = parsedUsername.error.issues[0]?.message ?? 'validation.usernameFormat';
      nextErrors.username = t(key as Parameters<typeof t>[0]);
    }

    if (temporaryPassword.length < 10) {
      nextErrors.temporaryPassword = t('validation.passwordMin10');
    } else if (getUtf8ByteLength(temporaryPassword) > BCRYPT_MAX_UTF8_BYTES) {
      nextErrors.temporaryPassword = t('validation.passwordMaxBytes');
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({
      nama: cleanName,
      username: cleanUsername,
      role,
      temporaryPassword,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.close')} className="sm:max-w-2xl gap-5 p-6 sm:p-7">
        <DialogHeader className="border-b border-border/70 pb-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
              <UserPlus className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <DialogTitle>{t('accounts.createDialogTitle')}</DialogTitle>
              <DialogDescription className="text-sm leading-relaxed">
                {t('accounts.createDialogDesc')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container"
            >
              {serverError}
            </div>
          )}

          {/* Balanced 2×2 Form Grid */}
          <div className="grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="account-fullname-input">{t('accounts.fullNameLabel')}</Label>
              <Input
                id="account-fullname-input"
                value={nama}
                onChange={(e) => {
                  setNama(e.target.value);
                  if (errors.nama) setErrors((prev) => ({ ...prev, nama: undefined }));
                }}
                placeholder={t('accounts.fullNamePlaceholder')}
                disabled={isSubmitting}
                autoFocus
                className="bg-surface-low"
                aria-invalid={Boolean(errors.nama)}
              />
              {errors.nama && <p className="mt-1.5 text-xs text-error">{errors.nama}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="account-username-input">{t('accounts.usernameLabel')}</Label>
              <Input
                id="account-username-input"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }));
                }}
                placeholder={t('accounts.usernamePlaceholder')}
                autoComplete="off"
                disabled={isSubmitting}
                className="bg-surface-low text-sm"
                aria-invalid={Boolean(errors.username)}
              />
              {errors.username ? (
                <p className="mt-1.5 text-xs text-error">{errors.username}</p>
              ) : (
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {t('accounts.usernameHint')}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="account-role-select">{t('accounts.roleLabel')}</Label>
              <AppSelect
                id="account-role-select"
                value={role}
                onChange={(val) => setRole(val as UserRole)}
                disabled={isSubmitting}
                options={[
                  { value: 'user', label: t('devBanner.userRole') },
                  { value: 'superadmin', label: t('devBanner.superadminRole') },
                ]}
              />
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {t('accounts.roleHint')}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="account-temp-password-input">{t('accounts.tempPasswordLabel')}</Label>
              <div className="relative">
                <Input
                  id="account-temp-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={temporaryPassword}
                  onChange={(e) => {
                    setTemporaryPassword(e.target.value);
                    if (errors.temporaryPassword) {
                      setErrors((prev) => ({ ...prev, temporaryPassword: undefined }));
                    }
                  }}
                  placeholder={t('accounts.tempPasswordPlaceholder')}
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  className="bg-surface-low pr-10"
                  aria-invalid={Boolean(errors.temporaryPassword)}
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
              {errors.temporaryPassword ? (
                <p className="mt-1.5 text-xs text-error">{errors.temporaryPassword}</p>
              ) : (
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {t('accounts.tempPasswordHint')}
                </p>
              )}
            </div>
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
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('pages.savingButton') : t('accounts.createButton')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
