import {
  differenceInCalendarDays,
  format,
  formatDistanceToNowStrict,
  isAfter,
  isBefore,
  isValid,
  parseISO,
} from 'date-fns';
import { th } from 'date-fns/locale';

/** Parse an ISO timestamp defensively. Returns null when unusable. */
export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = parseISO(value);
  return isValid(d) ? d : null;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Local-timezone friendly date label, e.g. "29 พ.ย. 2569". */
export function formatDate(value: string | null | undefined): string {
  const d = parseDate(value);
  if (!d) return '—';
  return format(d, 'd MMM yyyy', { locale: th });
}

export function formatDateTime(value: string | null | undefined): string {
  const d = parseDate(value);
  if (!d) return '—';
  return format(d, 'd MMM yyyy HH:mm', { locale: th });
}

/** "3 วันที่แล้ว" style relative label. */
export function timeAgo(value: string | null | undefined): string {
  const d = parseDate(value);
  if (!d) return '—';
  return formatDistanceToNowStrict(d, { addSuffix: true, locale: th });
}

/** ISO string for a local date input value (yyyy-MM-dd). */
export function toDateInputValue(value: string | null | undefined): string {
  const d = parseDate(value);
  if (!d) return '';
  return format(d, 'yyyy-MM-dd');
}

/** Build an ISO timestamp from a local date input; keeps "midnight local". */
export function fromDateInputValue(value: string, endOfDay = false): string {
  if (!value) return '';
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return '';
  const date = new Date(y, m - 1, d, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, 0);
  return date.toISOString();
}

export function daysLeft(deadline: string | null | undefined, from = new Date()): number | null {
  const d = parseDate(deadline);
  if (!d) return null;
  return differenceInCalendarDays(d, from);
}

export function isExpired(deadline: string | null | undefined, from = new Date()): boolean {
  const d = parseDate(deadline);
  if (!d) return false;
  return isBefore(d, from);
}

export function isFuture(value: string | null | undefined, from = new Date()): boolean {
  const d = parseDate(value);
  if (!d) return false;
  return isAfter(d, from);
}

/**
 * Period keys for missions. Both are computed in local time so the user's
 * clock defines "today"/"this week" consistently across the app.
 */
export function localDayKey(date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function localWeekKey(date = new Date()): string {
  const day = date.getDay(); // 0 = Sunday
  const diffToMonday = (day + 6) % 7;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - diffToMonday);
  return `W${format(monday, 'yyyy-MM-dd')}`;
}

/** "2 วัน 4 ชม." countdown used on cards with a deadline. */
export function countdownLabel(deadline: string | null | undefined): string {
  const d = parseDate(deadline);
  if (!d) return 'ไม่กำหนด';
  const ms = d.getTime() - Date.now();
  if (ms <= 0) return 'หมดเขตแล้ว';
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  if (days > 0) return `${days} วัน ${hours} ชม.`;
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours} ชม. ${minutes} น.`;
  return `${minutes} นาที`;
}
