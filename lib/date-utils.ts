/**
 * Local-timezone calendar date helpers so dates never shift at IST midnight boundaries.
 */

export function toLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetLocalDate(offsetDays: number, base: Date = new Date()): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDays);
  return d;
}

export function getOffsetLocalIsoDate(offsetDays: number, base: Date = new Date()): string {
  return toLocalIsoDate(getOffsetLocalDate(offsetDays, base));
}

export function formatLocalShortDate(date: Date = new Date(), withYear = false): string {
  return date.toLocaleDateString(
    'en-US',
    withYear
      ? { month: 'short', day: '2-digit', year: 'numeric' }
      : { month: 'short', day: '2-digit' }
  );
}

export function formatDateKeyHeading(dateKey: string): { label: string; formatted: string } {
  const iso = dateKey.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) {
    return { label: `Date ${dateKey}`, formatted: dateKey };
  }
  const parsed = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  if (Number.isNaN(parsed.getTime())) {
    return { label: `Date ${dateKey}`, formatted: dateKey };
  }
  const todayKey = toLocalIsoDate();
  const yesterdayKey = getOffsetLocalIsoDate(-1);
  const longMonthDay = parsed.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const weekday = parsed.toLocaleDateString('en-US', { weekday: 'long' });
  const formatted = parsed.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

  if (dateKey === todayKey) {
    return { label: `Today, ${longMonthDay}`, formatted };
  }
  if (dateKey === yesterdayKey) {
    return { label: `Yesterday, ${longMonthDay}`, formatted };
  }
  return { label: `${weekday}, ${longMonthDay}`, formatted };
}
