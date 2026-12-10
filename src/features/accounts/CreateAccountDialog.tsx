import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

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
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('accounts.createDialogTitle')}</DialogTitle>
          <DialogDescription>{t('accounts.createDialogDesc')}</DialogDescription>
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
              aria-invalid={Boolean(errors.nama)}
            />
            {errors.nama && <p className="text-xs text-negative">{errors.nama}</p>}
          </div>

          <div className="space-y-1.5">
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
              className="font-mono text-sm"
              aria-invalid={Boolean(errors.username)}
            />
            <p className="text-xs text-muted-foreground">{t('accounts.usernameHint')}</p>
            {errors.username && <p className="text-xs text-negative">{errors.username}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="account-role-select">{t('accounts.roleLabel')}</Label>
            <Select
              value={role}
              onValueChange={(val) => setRole(val as UserRole)}
              disabled={isSubmitting}
            >
              <SelectTrigger id="account-role-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">{t('devBanner.userRole')}</SelectItem>
                <SelectItem value="superadmin">{t('devBanner.superadminRole')}</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{t('accounts.roleHint')}</p>
          </div>

          <div className="space-y-1.5">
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
                className="pr-10"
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
            <p className="text-xs text-muted-foreground">{t('accounts.tempPasswordHint')}</p>
            {errors.temporaryPassword && (
              <p className="text-xs text-negative">{errors.temporaryPassword}</p>
            )}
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
