import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatIDR, type SupportedLocale } from '@shared/format';
import type { Mon04Warning } from '@shared/types';

interface Mon04WarningBannerProps {
  warning: Mon04Warning;
}

export function Mon04WarningBanner({ warning }: Mon04WarningBannerProps) {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  return (
    <div
      role="alert"
      className="flex items-start gap-3.5 rounded-lg border border-warning/35 bg-warning-container p-4 text-sm text-on-warning-container shadow-xs"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-warning/25 bg-surface/80 text-warning">
        <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
      </div>
      <div className="space-y-1 min-w-0">
        <p className="font-display text-sm font-semibold text-on-warning-container">
          {t('entries.mon04Title')}
        </p>
        <p className="text-xs leading-relaxed text-on-warning-container/90">
          {t('entries.mon04Description', {
            brand: warning.brand_nama,
            bulan: warning.bulan,
            entriesRevenue: formatIDR(warning.entries_total_revenue, locale),
            monthlyRevenue: formatIDR(warning.monthly_total_revenue, locale),
            difference: formatIDR(warning.difference, locale),
          })}
        </p>
      </div>
    </div>
  );
}
