import { useTranslation } from 'react-i18next';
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

interface AccountStatusDialogProps {
  targetUser: PublicUserSummary | null;
  isSubmitting: boolean;
  serverError: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function AccountStatusDialog({
  targetUser,
  isSubmitting,
  serverError,
  onOpenChange,
  onConfirm,
}: AccountStatusDialogProps) {
  const { t } = useTranslation();
  const isDeactivating = Boolean(targetUser?.aktif);

  return (
    <Dialog open={Boolean(targetUser)} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>
            {isDeactivating
              ? t('accounts.confirmDeactivateTitle')
              : t('accounts.confirmReactivateTitle')}
          </DialogTitle>
          <DialogDescription>
            {isDeactivating
              ? t('accounts.confirmDeactivateDesc', {
                  name: targetUser?.nama ?? '',
                  username: targetUser?.username ?? '',
                })
              : t('accounts.confirmReactivateDesc', {
                  name: targetUser?.nama ?? '',
                  username: targetUser?.username ?? '',
                })}
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-negative/30 bg-negative-muted px-3.5 py-2.5 text-sm text-negative"
          >
            {serverError}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            variant={isDeactivating ? 'destructive' : 'default'}
            onClick={onConfirm}
            disabled={isSubmitting}
          >
            {isSubmitting
              ? t('pages.savingButton')
              : isDeactivating
                ? t('accounts.confirmDeactivateButton')
                : t('accounts.confirmReactivateButton')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
