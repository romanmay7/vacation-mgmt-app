import { addDays, formatYmd, parseYmd } from "./dates";

export function weekdayIndex(ymd: string): number {
  return parseYmd(ymd).getDay();
}

/** Saturday and Sunday are the weekend (Mon–Fri workweek). */
export function isWeekend(ymd: string): boolean {
  const weekday = weekdayIndex(ymd);
  return weekday === 0 || weekday === 6;
}

export function calendarDayCount(startDate: string, endDate: string): number {
  if (!startDate || !endDate || endDate < startDate) {
    return 0;
  }
  let count = 0;
  let current = parseYmd(startDate);
  const end = parseYmd(endDate);
  while (current <= end) {
    count += 1;
    current = addDays(current, 1);
  }
  return count;
}

export function workingDayCount(startDate: string, endDate: string): number {
  if (!startDate || !endDate || endDate < startDate) {
    return 0;
  }
  let count = 0;
  let current = parseYmd(startDate);
  const end = parseYmd(endDate);
  while (current <= end) {
    const ymd = formatYmd(current);
    if (!isWeekend(ymd)) {
      count += 1;
    }
    current = addDays(current, 1);
  }
  return count;
}

export function formatDayCounts(calendarDays: number, workingDays: number): string {
  const workingLabel = workingDays === 1 ? "working day" : "working days";
  const calendarLabel = calendarDays === 1 ? "calendar day" : "calendar days";
  return `${workingDays} ${workingLabel} · ${calendarDays} ${calendarLabel}`;
}
