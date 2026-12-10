import { useTranslation } from 'react-i18next';
import type { BrandRecord } from '@shared/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface BrandStatusDialogProps {
  brand: BrandRecord | null;
  isSubmitting: boolean;
  serverError: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function BrandStatusDialog({
  brand,
  isSubmitting,
  serverError,
  onOpenChange,
  onConfirm,
}: BrandStatusDialogProps) {
  const { t } = useTranslation();
  const isDeactivating = Boolean(brand?.aktif);

  return (
    <Dialog open={Boolean(brand)} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>
            {isDeactivating ? t('brands.confirmDeactivateTitle') : t('brands.confirmReactivateTitle')}
          </DialogTitle>
          <DialogDescription>
            {isDeactivating
              ? t('brands.confirmDeactivateDesc', { name: brand?.nama ?? '' })
              : t('brands.confirmReactivateDesc', { name: brand?.nama ?? '' })}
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
                ? t('brands.confirmDeactivateButton')
                : t('brands.confirmReactivateButton')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
