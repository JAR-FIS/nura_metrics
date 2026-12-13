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
      className="inline-flex h-9 items-center rounded-DEFAULT border border-border bg-surface-container p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={() => setAppLanguage('id')}
        aria-pressed={current === 'id'}
        className={cn(
          'h-full rounded-sm px-2.5 text-xs font-semibold transition-colors duration-120 ease-out cursor-pointer whitespace-nowrap',
          current === 'id'
            ? 'bg-surface text-primary shadow-xs'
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
          'h-full rounded-sm px-2.5 text-xs font-semibold transition-colors duration-120 ease-out cursor-pointer whitespace-nowrap',
          current === 'en'
            ? 'bg-surface text-primary shadow-xs'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        EN
      </button>
    </div>
  );
}
