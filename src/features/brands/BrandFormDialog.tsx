import { useEffect, useState, type FormEvent } from 'react';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatIDR, type SupportedLocale } from '@shared/format';
import {
  calculateMarginPreview,
  marginDecimalToPercentNumber,
  normalizeBrandName,
  parseMarginPercentInput,
  percentInputToMarginDecimal,
} from '@shared/schemas';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface BrandFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  brand: BrandRecord | null;
  isSubmitting: boolean;
  serverError: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: { nama: string; margin: number }) => void;
}

function formatPreviewPercent(value: number, locale: SupportedLocale): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
    maximumFractionDigits: 2,
  }).format(value);
}

export function BrandFormDialog({
  open,
  mode,
  brand,
  isSubmitting,
  serverError,
  onOpenChange,
  onSubmit,
}: BrandFormDialogProps) {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const [nama, setNama] = useState('');
  const [marginPercentRaw, setMarginPercentRaw] = useState('');
  const [errors, setErrors] = useState<{ nama?: string; margin?: string }>({});

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && brand) {
      setNama(brand.nama);
      setMarginPercentRaw(String(marginDecimalToPercentNumber(brand.margin)));
    } else {
      setNama('');
      setMarginPercentRaw('40');
    }
    setErrors({});
  }, [open, mode, brand]);

  const parsedMarginPercent = parseMarginPercentInput(marginPercentRaw);
  const preview =
    parsedMarginPercent !== null && parsedMarginPercent > 0 && parsedMarginPercent <= 100
      ? calculateMarginPreview(parsedMarginPercent)
      : calculateMarginPreview(40);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors: { nama?: string; margin?: string } = {};
    const normalizedName = normalizeBrandName(nama);
    if (normalizedName.length < 2) {
      nextErrors.nama = t('validation.brandNameMin');
    } else if (normalizedName.length > 80) {
      nextErrors.nama = t('validation.brandNameMax');
    }

    const percentValue = parseMarginPercentInput(marginPercentRaw);
    if (percentValue === null) {
      nextErrors.margin = t('validation.marginPercentRequired');
    } else if (percentValue <= 0 || percentValue > 100) {
      nextErrors.margin = t('validation.marginRange');
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || percentValue === null) {
      return;
    }

    onSubmit({
      nama: normalizedName,
      margin: percentInputToMarginDecimal(percentValue),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>
            {mode === 'create' ? t('brands.createDialogTitle') : t('brands.editDialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {mode === 'create'
              ? t('brands.createDialogDesc')
              : t('brands.editDialogDesc', { name: brand?.nama ?? '' })}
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
            <Label htmlFor="brand-name-input">{t('brands.nameLabel')}</Label>
            <Input
              id="brand-name-input"
              value={nama}
              onChange={(e) => {
                setNama(e.target.value);
                if (errors.nama) setErrors((prev) => ({ ...prev, nama: undefined }));
              }}
              placeholder={t('brands.namePlaceholder')}
              disabled={isSubmitting}
              autoFocus
              aria-invalid={Boolean(errors.nama)}
            />
            {errors.nama && <p className="text-xs text-negative">{errors.nama}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="brand-margin-input">{t('brands.marginInputLabel')}</Label>
            <div className="relative">
              <Input
                id="brand-margin-input"
                type="text"
                inputMode="decimal"
                value={marginPercentRaw}
                onChange={(e) => {
                  setMarginPercentRaw(e.target.value);
                  if (errors.margin) setErrors((prev) => ({ ...prev, margin: undefined }));
                }}
                placeholder={t('brands.marginInputPlaceholder')}
                disabled={isSubmitting}
                className="pr-9 tabular-nums"
                aria-invalid={Boolean(errors.margin)}
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                %
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{t('brands.marginInputHint')}</p>
            {errors.margin && <p className="text-xs text-negative">{errors.margin}</p>}
          </div>

          {preview && (
            <div className="rounded-lg border border-border bg-secondary/40 p-3.5 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">{t('brands.marginPreviewTitle')}</p>
                <div className="flex items-center gap-3 font-medium tabular-nums">
                  <span className="text-primary">
                    {t('brands.marginPreviewMargin', {
                      margin: formatPreviewPercent(preview.marginPercent, locale),
                    })}
                  </span>
                  <span className="text-muted-foreground">
                    {t('brands.marginPreviewHpp', {
                      hpp: formatPreviewPercent(preview.estimatedHppPercent, locale),
                    })}
                  </span>
                </div>
              </div>
              <p className="text-muted-foreground">{t('brands.marginPreviewSubtitle')}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-md border border-border bg-card px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">
                    {t('brands.marginPreviewGrossMargin')}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
                    {formatIDR(preview.grossMarginBeforeMarketing, locale)}
                  </p>
                </div>
                <div className="rounded-md border border-border bg-card px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">
                    {t('brands.marginPreviewEstimatedHpp')}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
                    {formatIDR(preview.estimatedHpp, locale)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-md border border-warning/30 bg-warning-muted px-3.5 py-2.5 text-xs text-warning">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">{t('brands.historicalNotice')}</p>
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
              {isSubmitting ? t('pages.savingButton') : t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
