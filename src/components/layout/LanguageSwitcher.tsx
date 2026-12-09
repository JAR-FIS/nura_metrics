import { useTranslation } from 'react-i18next';
import { setAppLanguage } from '@/i18n';
import { cn } from '@/lib/utils';

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const current = i18n.language === 'en' ? 'en' : 'id';

  return (
    <div
      role="group"
      aria-label={t('common.switchLanguage')}
      className="inline-flex h-9 items-center rounded-md border border-border bg-secondary/70 p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={() => setAppLanguage('id')}
        aria-pressed={current === 'id'}
        className={cn(
          'h-full rounded px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
          current === 'id'
            ? 'bg-card text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setAppLanguage('en')}
        aria-pressed={current === 'en'}
        className={cn(
          'h-full rounded px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
          current === 'en'
            ? 'bg-card text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        EN
      </button>
    </div>
  );
}
