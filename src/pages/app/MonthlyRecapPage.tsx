import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { monthlyRecapSchema, type MonthlyRecapFormInput, type MonthlyRecapFormValues } from '@shared/schemas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api';

export function MonthlyRecapPage() {
  const { t } = useTranslation();
  const [validated, setValidated] = useState(false);

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
  });

  const brands = metaQuery.data?.brands ?? [];

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MonthlyRecapFormInput, unknown, MonthlyRecapFormValues>({
    resolver: zodResolver(monthlyRecapSchema),
    defaultValues: {
      brand_id: 'brand-nusantara',
      bulan: '2026-12',
      total_revenue: 150_000_000,
      total_order: 600,
      biaya_ads_alwayson: 5_000_000,
      catatan: '',
    },
  });

  const onSubmit = () => {
    setValidated(true);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">{t('pages.monthlyRecapTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('pages.monthlyRecapSubtitle')}</p>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t('nav.monthlyRecap')}</CardTitle>
          <CardDescription>{t('pages.monthlyFormNotice')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="recap-brand">Brand</Label>
                <select
                  id="recap-brand"
                  {...register('brand_id')}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.nama} ({Math.round(brand.margin * 100)}%)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recap-month">{t('pages.monthLabel')}</Label>
                <Input id="recap-month" type="month" {...register('bulan')} />
                {errors.bulan && <p className="text-xs text-negative">{errors.bulan.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="recap-rev">Total Revenue (IDR)</Label>
                <Input
                  id="recap-rev"
                  type="number"
                  min={0}
                  className="tabular-nums"
                  {...register('total_revenue', { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recap-orders">Total Order</Label>
                <Input
                  id="recap-orders"
                  type="number"
                  min={0}
                  className="tabular-nums"
                  {...register('total_order', { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recap-ao">Biaya Ads Always-On (IDR)</Label>
                <Input
                  id="recap-ao"
                  type="number"
                  min={0}
                  className="tabular-nums"
                  {...register('biaya_ads_alwayson', { valueAsNumber: true })}
                />
              </div>
            </div>

            {validated && (
              <div className="flex items-start gap-2 rounded-md border border-positive/30 bg-positive-surface p-3 text-xs text-positive">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{t('pages.monthlyFormNotice')}</span>
              </div>
            )}

            <Button type="submit">{t('common.save')}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
