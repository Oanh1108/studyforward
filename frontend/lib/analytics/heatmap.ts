/** A year of study as a grid of weeks, like GitHub's contribution graph. */

export type Metric = 'minutes' | 'words' | 'xp';

export interface ActivityDay {
  date: string;
  minutes: number;
  wordsLearned: number;
  xpEarned: number;
}

export interface Cell {
  /** YYYY-MM-DD */
  date: string;
  value: number;
  /** 0 (nothing) to 4 (a lot). */
  level: number;
}

/** The smallest value of levels 2, 3 and 4. Fixed, so a colour means the same amount in every month. */
const STEPS: Record<Metric, [number, number, number]> = {
  minutes: [10, 25, 50], // 25 minutes is the daily goal
  words: [5, 10, 20],
  xp: [20, 50, 100],
};

export const UNITS: Record<Metric, string> = { minutes: 'phút', words: 'từ', xp: 'XP' };

export const valueOf = (day: ActivityDay, metric: Metric) => (metric === 'words' ? day.wordsLearned : metric === 'xp' ? day.xpEarned : day.minutes);

export function levelOf(value: number, metric: Metric): number {
  if (value <= 0) return 0;
  const [two, three, four] = STEPS[metric];
  return value >= four ? 4 : value >= three ? 3 : value >= two ? 2 : 1;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** The years that can be picked, newest first. */
export function yearsOf(history: ActivityDay[], now: Date): number[] {
  const years = new Set([now.getFullYear(), ...history.map((d) => Number(d.date.slice(0, 4)))]);
  return [...years].filter(Number.isFinite).sort((a, b) => b - a);
}

/**
 * Weeks (Sunday first) covering a calendar year, the 53 weeks ending today ("last"), or the 53 weeks starting
 * today ("next", for what is scheduled). Days outside the period, or still to come unless looking ahead, are null.
 */
export function buildHeatmap(history: ActivityDay[], metric: Metric, period: number | 'last' | 'next', now: Date) {
  const values = new Map<string, number>();
  for (const day of history) {
    const key = day.date.slice(0, 10);
    values.set(key, (values.get(key) ?? 0) + valueOf(day, metric));
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const first = period === 'next' ? today : period === 'last' ? addDays(today, -today.getDay() - 52 * 7) : new Date(period, 0, 1);
  const last = period === 'next' ? addDays(today, -today.getDay() + 52 * 7 + 6) : period === 'last' ? today : new Date(period, 11, 31);
  const latest = period === 'next' ? last : today;

  const weeks: (Cell | null)[][] = [];
  const days: Cell[] = [];
  for (let start = addDays(first, -first.getDay()); start <= last; start = addDays(start, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(start, i);
        if (date < first || date > last || date > latest) return null;
        const key = dayKey(date);
        const value = values.get(key) ?? 0;
        const cell = { date: key, value, level: levelOf(value, metric) };
        days.push(cell);
        return cell;
      }),
    );
  }

  // A month is named over the first week that contains its first days.
  const months: { week: number; month: number }[] = [];
  weeks.forEach((week, i) => {
    const dayOne = addDays(first, -first.getDay() + i * 7);
    const end = addDays(dayOne, 6);
    const month = end.getMonth();
    if (months.at(-1)?.month !== month && (i === 0 || end.getDate() <= 7) && week.some(Boolean)) months.push({ week: i, month });
  });
  // two names closer than three columns would overlap
  const labels = months.filter((m, i) => i === months.length - 1 || months[i + 1].week - m.week >= 3);

  let longest = 0;
  let run = 0;
  for (const day of days) {
    run = day.value > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  // today not studied yet does not break the streak
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].value > 0) current++;
    else if (i !== days.length - 1) break;
  }

  const best = days.reduce<Cell | null>((a, d) => (d.value > (a?.value ?? 0) ? d : a), null);
  return {
    weeks,
    months: labels,
    total: days.reduce((sum, d) => sum + d.value, 0),
    activeDays: days.filter((d) => d.value > 0).length,
    longestStreak: longest,
    currentStreak: current,
    best,
  };
}
