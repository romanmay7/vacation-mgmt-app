import { addDaysYmd, isValidYmd } from "./dates";

export function weekdayIndex(ymd: string): number {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}

/** Saturday and Sunday are the weekend (Mon–Fri workweek). */
export function isWeekend(ymd: string): boolean {
  const weekday = weekdayIndex(ymd);
  return weekday === 0 || weekday === 6;
}

export function eachYmd(startDate: string, endDate: string): string[] {
  if (!isValidYmd(startDate) || !isValidYmd(endDate) || endDate < startDate) {
    return [];
  }

  const days: string[] = [];
  let current = startDate;
  while (current <= endDate) {
    days.push(current);
    current = addDaysYmd(current, 1);
  }
  return days;
}

export function calendarDayCount(startDate: string, endDate: string): number {
  return eachYmd(startDate, endDate).length;
}

export function workingDayCount(startDate: string, endDate: string): number {
  return eachYmd(startDate, endDate).filter((day) => !isWeekend(day)).length;
}
