/** Calendar dates as 'YYYY-MM-DD'. No times or zones, so a warranty never shifts by a day. */
export type Day = string;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n: number) => String(n).padStart(2, '0');

/** A real calendar date, or null (31 Feb is null, not 3 Mar). */
export function makeDay(y: number, m: number, d: number): Day | null {
  if (![y, m, d].every(Number.isInteger) || y < 1970 || y > 2200) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function isDay(value: unknown): value is Day {
  if (typeof value !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return !!m && makeDay(+m[1], +m[2], +m[3]) === value;
}

const parts = (day: Day) => day.split('-').map(Number) as [number, number, number];
const utc = (day: Day) => {
  const [y, m, d] = parts(day);
  return Date.UTC(y, m - 1, d);
};

/** The date on the phone's own clock. */
export function today(now: Date = new Date()): Day {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(day: Day, n: number): Day {
  return new Date(utc(day) + n * 86_400_000).toISOString().slice(0, 10);
}

/** Same day of the month, n months on; the month's last day when it has no such day (31 Jan + 1 = 28 Feb). */
export function addMonths(day: Day, n: number): Day {
  const [y, m, d] = parts(day);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return `${first.getUTCFullYear()}-${pad(first.getUTCMonth() + 1)}-${pad(Math.min(d, last))}`;
}

export const daysBetween = (from: Day, to: Day) => Math.round((utc(to) - utc(from)) / 86_400_000);

/** Whole calendar months from one day to a later one. */
export function monthsBetween(from: Day, to: Day): number {
  const [y1, m1] = parts(from);
  const [y2, m2] = parts(to);
  let n = (y2 - y1) * 12 + (m2 - m1);
  if (n > 0 && addMonths(from, n) > to) n -= 1;
  return n;
}

/** 12 Mar 2027 */
export function showDay(day: Day): string {
  const [y, m, d] = parts(day);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** Fri, 12 Mar 2027 */
export const showLongDay = (day: Day) => `${WEEKDAYS[new Date(utc(day)).getUTCDay()]}, ${showDay(day)}`;

export const monthName = (index: number) => MONTHS[index];

/** The moment 'day' reaches 'HH:MM' on the phone's own clock. */
export function at(day: Day, time: string): number {
  const [y, m, d] = parts(day);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min, 0, 0).getTime();
}
