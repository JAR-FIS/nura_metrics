import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import {
  formatCompactIDR,
  formatIDR,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import type { CostCompositionItem, DashboardMonthlyPoint } from '@shared/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useTheme } from '@/lib/theme';

interface DashboardChartsProps {
  monthlySeries: DashboardMonthlyPoint[];
  costComposition: CostCompositionItem[];
}

export function DashboardCharts({ monthlySeries, costComposition }: DashboardChartsProps) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#263244' : '#E2E8F0';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipBg = isDark ? '#111827' : '#FFFFFF';
  const tooltipBorder = isDark ? '#263244' : '#E2E8F0';
  const tooltipText = isDark ? '#F1F5F9' : '#0F172A';

  const primaryColor = isDark ? '#2DD4BF' : '#0F766E';
  const costColor = isDark ? '#64748B' : '#94A3B8';
  const sdkColor = isDark ? '#4ADE80' : '#15803D';
  const breakEvenColor = isDark ? '#FBBF24' : '#B45309';

  const piePalette = isDark
    ? ['#2DD4BF', '#60A5FA', '#FBBF24', '#94A3B8', '#A78BFA']
    : ['#0F766E', '#0284C7', '#D97706', '#64748B', '#475569'];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* G1: Revenue vs Total Biaya + SDK */}
      <Card className="xl:col-span-7">
        <CardHeader>
          <CardTitle>{t('dashboard.chartRevVsCostTitle')}</CardTitle>
          <CardDescription>{t('dashboard.chartRevVsCostSubtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlySeries} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactIDR(Number(v), locale)}
                  width={76}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '0.5rem',
                    color: tooltipText,
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    formatIDR(typeof value === 'number' ? value : Number(value), locale),
                    String(name),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  dataKey="revenue"
                  name={t('dashboard.legendRevenue')}
                  fill={primaryColor}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="totalBiaya"
                  name={t('dashboard.legendTotalBiaya')}
                  fill={costColor}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                />
                <Line
                  type="monotone"
                  dataKey="sdk"
                  name={t('dashboard.legendSdk')}
                  stroke={sdkColor}
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: sdkColor }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* G6: Cost Composition */}
      <Card className="xl:col-span-5">
        <CardHeader>
          <CardTitle>{t('dashboard.chartCostCompTitle')}</CardTitle>
          <CardDescription>{t('dashboard.chartCostCompSubtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          {costComposition.length === 0 ? (
            <div className="flex h-[290px] items-center justify-center rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              {t('dashboard.chartEmptyCost')}
            </div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="h-[190px] w-full sm:w-[156px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={costComposition}
                      dataKey="nominal"
                      nameKey="kategori"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {costComposition.map((entry, idx) => (
                        <Cell key={entry.kategori} fill={piePalette[idx % piePalette.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '0.5rem',
                        color: tooltipText,
                        fontSize: '12px',
                      }}
                      formatter={(value) => formatIDR(Number(value), locale)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="flex-1 space-y-2.5 min-w-0">
                {costComposition.map((item, idx) => (
                  <div key={item.kategori} className="flex items-start justify-between gap-2 text-xs">
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className="mt-1 h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: piePalette[idx % piePalette.length] }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-foreground leading-snug">{item.kategori}</p>
                        <p className="text-muted-foreground whitespace-nowrap">
                          {item.isAds ? 'Ads (ROAS)' : 'Non-Ads'} · {item.sharePercent.toFixed(1)}%
                        </p>
                      </div>
                    </div>
                    <span className="font-medium tabular-nums text-foreground whitespace-nowrap">
                      {formatIDR(item.nominal, locale)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* G2: ROAS Gabungan vs Break-even ROAS */}
      <Card className="xl:col-span-12">
        <CardHeader>
          <CardTitle>{t('dashboard.chartRoasTitle')}</CardTitle>
          <CardDescription>{t('dashboard.chartRoasSubtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlySeries} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Number(v).toFixed(1)}x`}
                  width={56}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '0.5rem',
                    color: tooltipText,
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    value === null || value === undefined ? '–' : formatRatio(Number(value), locale),
                    String(name),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Line
                  type="monotone"
                  dataKey="roasGabungan"
                  name={t('dashboard.legendRoas')}
                  stroke={primaryColor}
                  strokeWidth={2.5}
                  connectNulls={false}
                  dot={{ r: 4, fill: primaryColor }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="beRoasGabungan"
                  name={t('dashboard.legendBeRoas')}
                  stroke={breakEvenColor}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  connectNulls={false}
                  dot={{ r: 3.5, fill: breakEvenColor }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
