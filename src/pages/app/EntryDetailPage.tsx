import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  formatIDR,
  formatInteger,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { apiClient } from '@/lib/api';

export function EntryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const { data } = useQuery({
    queryKey: ['dashboard-preview', 'all', 'last-3-months', true],
    queryFn: () =>
      apiClient.getDashboardPreview({
        brand: 'all',
        period: 'last-3-months',
        compare: true,
      }),
  });

  const entry = data?.recentEntries.find((item) => item.id === id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono text-muted-foreground">ID: {id}</p>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {entry ? entry.nama : t('pages.entryDetailTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('pages.entryDetailSubtitle')}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/entri">
            <ArrowLeft className="h-4 w-4" />
            <span>{t('common.back')}</span>
          </Link>
        </Button>
      </div>

      {!entry ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            {t('pages.phaseNoticeBanner')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>{entry.brandNama}</CardTitle>
              <CardDescription>
                {entry.tanggalMulai} — {entry.tanggalSelesai} · {t('pages.marginSnapshotPrefix')}{' '}
                {Math.round(entry.marginSnapshot * 100)}%
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">{t('dashboard.kpiRevenue')}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">{formatIDR(entry.revenue, locale)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('dashboard.kpiTotalBiaya')}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">{formatIDR(entry.totalBiaya, locale)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('dashboard.kpiTotalOrder')}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {formatInteger(entry.jumlahOrder, locale)}
                  </p>
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">{t('pages.costBreakdownHeading')}</p>
                <div className="divide-y divide-border rounded-md border border-border">
                  {entry.costs.map((cost) => (
                    <div key={cost.kategoriNama} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                      <div>
                        <span className="font-medium text-foreground">{cost.kategoriNama}</span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {cost.isAds ? 'Ads (ROAS)' : 'Non-Ads'}
                        </span>
                      </div>
                      <span className="font-medium tabular-nums">{formatIDR(cost.nominal, locale)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {entry.catatan && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground">{t('pages.notesHeading')}</p>
                  <p className="text-sm text-foreground/90">{entry.catatan}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>{t('pages.entryMetricsHeading')}</CardTitle>
                <IndicatorStatus
                  tone={entry.indicator}
                  label={
                    entry.indicator === 'positive'
                      ? t('dashboard.statusAboveBreakEven')
                      : entry.indicator === 'negative'
                        ? t('dashboard.statusBelowBreakEven')
                        : t('dashboard.statusNeutralNoAds')
                  }
                />
              </div>
              <CardDescription>{t('devBanner.shortLabel')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                { label: 'ROAS', value: formatRatio(entry.roas, locale) },
                { label: 'Break-even ROAS', value: formatRatio(entry.beRoas, locale) },
                { label: 'ROI', value: formatPercent(entry.roi, locale, 2) },
                { label: 'CPA', value: formatIDR(entry.cpa, locale) },
                { label: 'AOV', value: formatIDR(entry.aov, locale) },
                { label: t('dashboard.kpiSdk'), value: formatIDR(entry.sdk, locale) },
                { label: t('dashboard.kpiLabaSetelahHpp'), value: formatIDR(entry.labaSetelahHpp, locale) },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between border-b border-border pb-2 last:border-0">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="font-semibold tabular-nums text-foreground">{row.value}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
