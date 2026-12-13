import { UserCheck, UserX } from 'lucide-react';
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
          <div className="flex items-start gap-3.5">
            <div
              className={
                isDeactivating
                  ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-error/25 bg-error-container text-error'
                  : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-success/25 bg-success-container text-success'
              }
            >
              {isDeactivating ? (
                <UserX className="h-5 w-5" aria-hidden="true" />
              ) : (
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1.5">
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
            </div>
          </div>
        </DialogHeader>

        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-error/30 bg-error-container px-3.5 py-2.5 text-sm text-on-error-container"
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
