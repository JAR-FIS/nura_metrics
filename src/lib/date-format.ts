import { UNAVAILABLE_SYMBOL, type SupportedLocale } from '@shared/format';

/**
 * Formats an ISO 8601 UTC timestamp in the user's device/browser local timezone.
 * Timestamps are stored as UTC in Google Sheets and displayed locally without a hardcoded zone suffix.
 */
export function formatLocalDateTime(
  isoString: string | null | undefined,
  locale: SupportedLocale = 'id',
): string {
  if (!isoString) return UNAVAILABLE_SYMBOL;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return UNAVAILABLE_SYMBOL;

  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Returns today's calendar date (YYYY-MM-DD) in the user's device local timezone.
 */
export function getLocalTodayIsoDate(): string {
  const now = new Date();
  const y = String(now.getFullYear());
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the current calendar month (YYYY-MM) in the user's device local timezone.
 */
export function getLocalCurrentMonth(): string {
  return getLocalTodayIsoDate().slice(0, 7);
}

/**
 * Formats a pure YYYY-MM calendar month string nicely (e.g. "Des 2026" / "Dec 2026")
 * without local-timezone shifting.
 */
export function formatMonthLabel(
  isoMonth: string | null | undefined,
  locale: SupportedLocale = 'id',
): string {
  if (!isoMonth || !/^\d{4}-(0[1-9]|1[0-2])$/.test(isoMonth)) return UNAVAILABLE_SYMBOL;
  const [y, m] = isoMonth.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'id-ID', {
    timeZone: 'UTC',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

/**
 * Formats a pure YYYY-MM-DD calendar date concisely for display (e.g. "12 Des 2026" / "12 Dec 2026")
 * without local-timezone day-shift bugs.
 */
export function formatCalendarDate(
  isoDate: string | null | undefined,
  locale: SupportedLocale = 'id',
): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return UNAVAILABLE_SYMBOL;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'id-ID', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}
