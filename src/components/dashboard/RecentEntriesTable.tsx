import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  formatIDR,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import type { DashboardEntryPreview, EntryTypeCode } from '@shared/types';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

interface RecentEntriesTableProps {
  entries: DashboardEntryPreview[];
}

export function RecentEntriesTable({ entries }: RecentEntriesTableProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const getTypeLabel = (code: EntryTypeCode): string => {
    if (code === 'EVENT_PAMERAN') return t('dashboard.entryTypeEventPameran');
    if (code === 'EVENT_BULANAN') return t('dashboard.entryTypeEventBulanan');
    return t('dashboard.entryTypeCampaign');
  };

  const getEntryStatusLabel = (entry: DashboardEntryPreview): string => {
    if (!entry.tujuan.includes('CLOSING')) {
      return t('dashboard.statusNeutralNonClosing');
    }
    if (entry.biayaAds === 0 || entry.roas === null) {
      return t('dashboard.statusNeutralNoAds');
    }
    if (entry.indicator === 'positive') {
      return t('dashboard.statusAboveBreakEven');
    }
    return t('dashboard.statusBelowBreakEven');
  };

  if (entries.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        {t('dashboard.tableEmpty')}
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>{t('dashboard.tableColName')}</TableHead>
          <TableHead>{t('dashboard.tableColBrand')}</TableHead>
          <TableHead>{t('dashboard.tableColType')}</TableHead>
          <TableHead>{t('dashboard.tableColDate')}</TableHead>
          <TableHead className="text-right">{t('dashboard.tableColRevenue')}</TableHead>
          <TableHead className="text-right">{t('dashboard.tableColTotalCost')}</TableHead>
          <TableHead className="text-right">{t('dashboard.tableColRoas')}</TableHead>
          <TableHead className="text-right">{t('dashboard.tableColRoi')}</TableHead>
          <TableHead className="text-right">{t('dashboard.tableColLh')}</TableHead>
          <TableHead>{t('dashboard.tableColStatus')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow
            key={entry.id}
            className="cursor-pointer"
            onClick={() => navigate(`/app/entri/${entry.id}`)}
          >
            <TableCell className="font-medium">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/app/entri/${entry.id}`);
                }}
                className="text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:underline cursor-pointer"
              >
                {entry.nama}
              </button>
              <div className="mt-0.5 text-xs text-muted-foreground font-mono">
                {entry.tujuan.join(' · ')}
              </div>
            </TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">{entry.brandNama}</TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">{getTypeLabel(entry.tipe)}</TableCell>
            <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground text-xs">
              {entry.tanggalMulai}
            </TableCell>
            <TableCell className="text-right tabular-nums font-medium whitespace-nowrap">
              {formatIDR(entry.revenue, locale)}
            </TableCell>
            <TableCell className="text-right tabular-nums text-muted-foreground whitespace-nowrap">
              {formatIDR(entry.totalBiaya, locale)}
            </TableCell>
            <TableCell className="text-right tabular-nums whitespace-nowrap">
              {formatRatio(entry.roas, locale)}
            </TableCell>
            <TableCell
              className={cn(
                'text-right tabular-nums whitespace-nowrap',
                entry.roi !== null && entry.roi < 0 ? 'text-negative' : 'text-foreground',
              )}
            >
              {formatPercent(entry.roi, locale, 1)}
            </TableCell>
            <TableCell
              className={cn(
                'text-right tabular-nums font-medium whitespace-nowrap',
                entry.labaSetelahHpp < 0 ? 'text-negative' : 'text-positive',
              )}
            >
              {formatIDR(entry.labaSetelahHpp, locale)}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <IndicatorStatus tone={entry.indicator} label={getEntryStatusLabel(entry)} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
