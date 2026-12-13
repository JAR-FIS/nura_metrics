import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  History,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatInteger, type SupportedLocale } from '@shared/format';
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
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, apiClient } from '@/lib/api';

const REQUIRED_PHRASE = 'RESET DATA';
const FALLBACK_PRESERVED_TABS = ['Users', 'Sessions', 'Categories', 'Options', 'Glossary'];

interface WorkspaceResetDialogProps {
  open: boolean;
  isSubmitting: boolean;
  serverError: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: { password: string; confirmationPhrase: string }) => void;
}

export function WorkspaceResetDialog({
  open,
  isSubmitting,
  serverError,
  onOpenChange,
  onSubmit,
}: WorkspaceResetDialogProps) {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const [confirmationPhrase, setConfirmationPhrase] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const previewQuery = useQuery({
    queryKey: ['workspace-reset-preview'],
    queryFn: () => apiClient.getWorkspaceResetPreview(),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (!open) return;
    setConfirmationPhrase('');
    setPassword('');
    setShowPassword(false);
  }, [open]);

  const preview = previewQuery.data?.preview;
  const preservedTabs = preview?.preservedTabs ?? FALLBACK_PRESERVED_TABS;
  const isPhraseValid = confirmationPhrase.trim() === REQUIRED_PHRASE;
  const canSubmit = isPhraseValid && password.length > 0 && !isSubmitting;

  const previewErrorMessage = (() => {
    if (!previewQuery.isError) return null;
    if (previewQuery.error instanceof ApiError) {
      if (previewQuery.error.code === 'FIXTURE_MODE_READONLY') {
        return t('accounts.workspaceReset.errorFixtureReadonly');
      }
      if (previewQuery.error.code === 'FORBIDDEN') {
        return t('accounts.workspaceReset.errorForbidden');
      }
    }
    return t('accounts.workspaceReset.previewError');
  })();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      password,
      confirmationPhrase: confirmationPhrase.trim(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent
        closeLabel={t('common.close')}
        className="sm:max-w-2xl gap-5 p-6 sm:p-7 max-h-[92vh] overflow-y-auto"
      >
        <DialogHeader className="border-b border-border/70 pb-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-error/30 bg-error-container text-error">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <DialogTitle>{t('accounts.workspaceReset.dialogTitle')}</DialogTitle>
              <DialogDescription className="text-sm leading-relaxed">
                {t('accounts.workspaceReset.dialogDesc')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-error/35 bg-error-container px-4 py-3 text-sm font-medium text-on-error-container"
            >
              {serverError}
            </div>
          )}

          {/* Impact Summary Strip */}
          <div className="space-y-3 rounded-lg border border-error/25 bg-surface-low p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-error">
                {t('accounts.workspaceReset.impactHeading')}
              </p>
              {preview && (
                <span className="inline-flex items-center rounded-full border border-error/25 bg-error-container px-2.5 py-0.5 text-xs font-semibold text-on-error-container tabular-nums">
                  {t('accounts.workspaceReset.totalRowsLabel', {
                    count: formatInteger(preview.totalRowsToClear, locale),
                  })}
                </span>
              )}
            </div>

            {previewQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <Skeleton className="h-16 w-full rounded-md" />
                <Skeleton className="h-16 w-full rounded-md" />
                <Skeleton className="h-16 w-full rounded-md" />
                <Skeleton className="h-16 w-full rounded-md" />
              </div>
            ) : previewErrorMessage ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-error/30 bg-error-container/60 px-3.5 py-2.5 text-xs text-on-error-container">
                <span>{previewErrorMessage}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => previewQuery.refetch()}
                  className="h-7 px-2.5 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t('common.retry')}</span>
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { key: 'brands', label: t('accounts.workspaceReset.tabBrands'), count: preview?.brandsCount ?? 0 },
                    { key: 'entries', label: t('accounts.workspaceReset.tabEntries'), count: preview?.entriesCount ?? 0 },
                    { key: 'entryCosts', label: t('accounts.workspaceReset.tabEntryCosts'), count: preview?.entryCostsCount ?? 0 },
                    { key: 'monthly', label: t('accounts.workspaceReset.tabMonthly'), count: preview?.monthlyCount ?? 0 },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="rounded-md border border-error/20 bg-surface px-3 py-2.5"
                    >
                      <p className="text-[11px] font-medium text-muted-foreground">{item.label}</p>
                      <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                        {formatInteger(item.count, locale)}{' '}
                        <span className="text-[11px] font-normal text-muted-foreground">
                          {t('accounts.workspaceReset.rowUnit')}
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
                {preview && preview.totalRowsToClear === 0 && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {t('accounts.workspaceReset.emptyNotice')}
                  </p>
                )}
              </>
            )}

            {/* Preserved Tabs Strip */}
            <div className="border-t border-border/60 pt-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-on-success-container">
                <ShieldCheck className="h-3.5 w-3.5 text-success shrink-0" aria-hidden="true" />
                <span>{t('accounts.workspaceReset.preservedHeading')}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {preservedTabs.map((tabName) => (
                  <span
                    key={tabName}
                    className="inline-flex items-center rounded-full border border-success/25 bg-success-container px-2.5 py-0.5 text-[11px] font-medium text-on-success-container"
                  >
                    {tabName}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Recovery Notice */}
          <div className="flex items-start gap-2.5 rounded-md border border-warning/30 bg-warning-container/60 px-3.5 py-2.5 text-xs leading-relaxed text-on-warning-container">
            <History className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <span>{t('accounts.workspaceReset.dangerZoneRecoveryNote')}</span>
          </div>

          {/* Required Confirmation Inputs Side-by-Side */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="workspace-reset-phrase-input">
                {t('accounts.workspaceReset.phraseLabel')}
              </Label>
              <Input
                id="workspace-reset-phrase-input"
                type="text"
                value={confirmationPhrase}
                onChange={(e) => setConfirmationPhrase(e.target.value)}
                placeholder={t('accounts.workspaceReset.phrasePlaceholder')}
                autoComplete="off"
                spellCheck={false}
                disabled={isSubmitting}
                className="bg-surface-low font-medium tracking-wide"
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t('accounts.workspaceReset.phraseHint')}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="workspace-reset-password-input">
                {t('accounts.workspaceReset.passwordLabel')}
              </Label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="workspace-reset-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('accounts.workspaceReset.passwordPlaceholder')}
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  className="bg-surface-low pl-9 pr-10"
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
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t('accounts.workspaceReset.passwordHint')}
              </p>
            </div>
          </div>

          <DialogFooter className="border-t border-border/70 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={!canSubmit}
              className="gap-2"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {isSubmitting
                  ? t('accounts.workspaceReset.submittingButton')
                  : t('accounts.workspaceReset.confirmButton')}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
