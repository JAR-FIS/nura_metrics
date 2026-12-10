import { UNAVAILABLE_SYMBOL, type SupportedLocale } from '@shared/format';

/**
 * Formats ISO timestamps in Asia/Jakarta (WIB) timezone for master data audit metadata.
 */
export function formatJakartaDateTime(
  isoString: string | null | undefined,
  locale: SupportedLocale = 'id',
): string {
  if (!isoString) return UNAVAILABLE_SYMBOL;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return UNAVAILABLE_SYMBOL;

  const formatted = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${formatted} WIB`;
}
