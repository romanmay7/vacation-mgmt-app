const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayYmd(now = new Date()): string {
  return formatYmd(now);
}

export function isValidYmd(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function addDaysYmd(ymd: string, days: number): string {
  const match = DATE_PATTERN.exec(ymd);
  if (!match) {
    throw new Error(`Invalid date: ${ymd}`);
  }
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days);
  return formatYmd(date);
}
