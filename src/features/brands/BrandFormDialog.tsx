import { useEffect, useState, type FormEvent } from 'react';
import { Info, Store } from 'lucide-react';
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
      <DialogContent closeLabel={t('common.close')} className="sm:max-w-2xl gap-5 p-6 sm:p-7">
        <DialogHeader className="border-b border-border/70 pb-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
              <Store className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <DialogTitle>
                {mode === 'create' ? t('brands.createDialogTitle') : t('brands.editDialogTitle')}
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed">
                {mode === 'create'
                  ? t('brands.createDialogDesc')
                  : t('brands.editDialogDesc', { name: brand?.nama ?? '' })}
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

          {/* Balanced 2-Column Grid: Brand Name (6 cols) & Margin % (6 cols) */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
            <div className="space-y-2 sm:col-span-6">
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
                className="bg-surface-low"
                aria-invalid={Boolean(errors.nama)}
              />
              {errors.nama && <p className="mt-1.5 text-xs text-error">{errors.nama}</p>}
            </div>

            <div className="space-y-2 sm:col-span-6">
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
                  className="bg-surface-low pr-9 tabular-nums font-medium"
                  aria-invalid={Boolean(errors.margin)}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                  %
                </span>
              </div>
              {errors.margin ? (
                <p className="mt-1.5 text-xs text-error">{errors.margin}</p>
              ) : (
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {t('brands.marginInputHint')}
                </p>
              )}
            </div>
          </div>

          {preview && (
            <div className="rounded-lg border border-primary/15 bg-info-container/70 p-4 text-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-sm font-semibold text-on-info-container">
                  {t('brands.marginPreviewTitle')}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium tabular-nums">
                  <span className="rounded-full bg-surface px-2.5 py-0.5 text-primary border border-primary/15">
                    {t('brands.marginPreviewMargin', {
                      margin: formatPreviewPercent(preview.marginPercent, locale),
                    })}
                  </span>
                  <span className="text-on-info-container/85">
                    ·{' '}
                    {t('brands.marginPreviewHpp', {
                      hpp: formatPreviewPercent(preview.estimatedHppPercent, locale),
                    })}
                  </span>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-on-info-container/85">
                {t('brands.marginPreviewSubtitle')}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-border/70 bg-surface px-3.5 py-2.5">
                  <p className="text-xs text-muted-foreground">
                    {t('brands.marginPreviewGrossMargin')}
                  </p>
                  <p className="mt-1 font-display text-base font-semibold text-foreground tabular-nums">
                    {formatIDR(preview.grossMarginBeforeMarketing, locale)}
                  </p>
                </div>
                <div className="rounded-md border border-border/70 bg-surface px-3.5 py-2.5">
                  <p className="text-xs text-muted-foreground">
                    {t('brands.marginPreviewEstimatedHpp')}
                  </p>
                  <p className="mt-1 font-display text-base font-semibold text-foreground tabular-nums">
                    {formatIDR(preview.estimatedHpp, locale)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning-container p-4 text-xs text-on-warning-container">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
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
