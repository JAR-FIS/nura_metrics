import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { entrySchema, type EntryFormInput, type EntryFormValues } from '@shared/schemas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api';

export function NewEntryPage() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.language === 'en';
  const [validated, setValidated] = useState(false);

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
  });

  const brands = metaQuery.data?.brands ?? [];
  const typeOptions = (metaQuery.data?.options ?? []).filter((o) => o.jenis === 'tipe');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EntryFormInput, unknown, EntryFormValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: {
      brand_id: '',
      tipe: 'CAMPAIGN',
      nama: '',
      tujuan: ['CLOSING'],
      catatan: '',
      tanggal_mulai: '2026-12-12',
      tanggal_selesai: '2026-12-14',
      revenue: 0,
      jumlah_order: 0,
      costs: [],
    },
  });

  const onSubmit = () => {
    setValidated(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-foreground">{t('pages.newEntryTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t('pages.newEntrySubtitle')}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/entri">
            <ArrowLeft className="h-4 w-4" />
            <span>{t('common.back')}</span>
          </Link>
        </Button>
      </div>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{t('nav.newEntry')}</CardTitle>
          <CardDescription>{t('pages.entryFormNotice')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="entry-brand">Brand</Label>
                <select
                  id="entry-brand"
                  {...register('brand_id')}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {brands.length === 0 ? (
                    <option value="">{t('pages.brandsEmpty')}</option>
                  ) : (
                    brands.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.nama} ({Math.round(brand.margin * 100)}%)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="entry-type">{t('dashboard.tableColType')}</Label>
                <select
                  id="entry-type"
                  {...register('tipe')}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {typeOptions.length > 0 ? (
                    typeOptions.map((opt) => (
                      <option key={opt.id} value={opt.kode}>
                        {opt.kode} — {(isEnglish && opt.label_en) || opt.label}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="CAMPAIGN">CAMPAIGN — {t('dashboard.entryTypeCampaign')}</option>
                      <option value="EVENT_PAMERAN">EVENT_PAMERAN — {t('dashboard.entryTypeEventPameran')}</option>
                      <option value="EVENT_BULANAN">EVENT_BULANAN — {t('dashboard.entryTypeEventBulanan')}</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entry-name">{t('dashboard.tableColName')}</Label>
              <Input
                id="entry-name"
                placeholder={t('pages.entryNamePlaceholder')}
                aria-invalid={Boolean(errors.nama)}
                {...register('nama')}
              />
              {errors.nama && <p className="text-xs text-negative">{errors.nama.message}</p>}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="entry-start">{t('pages.startDateLabel')}</Label>
                <Input id="entry-start" type="date" {...register('tanggal_mulai')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="entry-end">{t('pages.endDateLabel')}</Label>
                <Input id="entry-end" type="date" {...register('tanggal_selesai')} />
                {errors.tanggal_selesai?.message && (
                  <p className="text-xs text-negative">{t(errors.tanggal_selesai.message)}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="entry-revenue">Revenue (IDR)</Label>
                <Input
                  id="entry-revenue"
                  type="number"
                  min={0}
                  step={1}
                  className="tabular-nums"
                  {...register('revenue', { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="entry-orders">Total Order</Label>
                <Input
                  id="entry-orders"
                  type="number"
                  min={0}
                  step={1}
                  className="tabular-nums"
                  {...register('jumlah_order', { valueAsNumber: true })}
                />
              </div>
            </div>

            {validated && (
              <div className="flex items-start gap-2 rounded-md border border-positive/30 bg-positive-surface p-3 text-xs text-positive">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{t('pages.entryFormNotice')}</span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <Button type="submit">{t('common.save')}</Button>
              <Button asChild type="button" variant="outline">
                <Link to="/app/entri">{t('common.cancel')}</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
