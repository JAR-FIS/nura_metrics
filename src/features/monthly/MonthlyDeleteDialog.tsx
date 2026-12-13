import { AlertCircle, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface MonthlyDeleteDialogProps {
  open: boolean;
  brandName: string;
  month: string;
  isDeleting: boolean;
  serverError: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function MonthlyDeleteDialog({
  open,
  brandName,
  month,
  isDeleting,
  serverError,
  onOpenChange,
  onConfirm,
}: MonthlyDeleteDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" closeLabel={t('common.close')}>
        <DialogHeader>
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-error/25 bg-error-container text-error">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <DialogTitle>{t('monthly.deleteDialogTitle')}</DialogTitle>
              <DialogDescription>
                {t('monthly.deleteDialogDesc', { brand: brandName, month })}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-error/30 bg-error-container p-3 text-xs text-on-error-container"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" />
            <span>{serverError}</span>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isDeleting}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isDeleting}
            onClick={onConfirm}
          >
            <Trash2 className="h-4 w-4" />
            <span>{isDeleting ? t('monthly.deletingButton') : t('monthly.deleteConfirmButton')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
