/** What the focus hub says about today's goal and which place to point the learner at. Plain functions so they can be tested. */

export interface GoalStatus {
  reached: boolean;
  /** The headline: "56/25 phút" would read as an error, so a met goal says so instead. */
  label: string;
  /** The small second line. */
  detail: string;
  /** 0 to 100, for the bar. */
  percent: number;
}

export function goalStatus(today: number, goal: number): GoalStatus {
  const g = Math.max(1, goal);
  const t = Math.max(0, today);
  if (t >= g) {
    return { reached: true, label: 'Đạt mục tiêu', detail: t === g ? `${t}/${g} phút` : `vượt ${t - g} phút`, percent: 100 };
  }
  return { reached: false, label: `${t}/${g} phút`, detail: `còn ${g - t} phút`, percent: Math.round((t / g) * 100) };
}

/** The place the learner studied in last (history is newest first), or null when there is no history yet. */
export function lastUsedMode(rows: { mode?: string }[]): string | null {
  return rows.length ? (rows[0].mode ?? 'flight') : null;
}

/** The one card to stand out: the place in progress, else the last one used. */
export function highlightedMode(running: string | null, rows: { mode?: string }[]): { mode: string; why: 'running' | 'last' } | null {
  if (running) return { mode: running, why: 'running' };
  const last = lastUsedMode(rows);
  return last ? { mode: last, why: 'last' } : null;
}

/** A session that ran its full length counts as done, even if it was ended by hand in the last moment. */
export function ranFull(row: { status?: string; actualMinutes: number; targetMinutes: number }): boolean {
  return row.status === 'completed' || row.actualMinutes >= row.targetMinutes;
}

/** The log gathered under one heading per day, in the learner's own time zone. Rows stay newest first. */
export function groupByDay<T extends { createdAt: string }>(rows: T[], now: Date): { label: string; rows: T[] }[] {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const label = (date: Date) => {
    if (date.toDateString() === now.toDateString()) return 'Hôm nay';
    if (date.toDateString() === yesterday.toDateString()) return 'Hôm qua';
    const day = date.getDay() === 0 ? 'Chủ nhật' : `Thứ ${date.getDay() + 1}`;
    const month = `${date.getDate()}/${date.getMonth() + 1}`;
    return `${day}, ${month}${date.getFullYear() === now.getFullYear() ? '' : `/${date.getFullYear()}`}`;
  };
  const groups: { label: string; rows: T[] }[] = [];
  for (const row of rows) {
    const name = label(new Date(row.createdAt));
    const last = groups[groups.length - 1];
    if (last?.label === name) last.rows.push(row);
    else groups.push({ label: name, rows: [row] });
  }
  return groups;
}

/**
 * The newest `maxDays` study days, each listing up to `maxPerDay` sessions. A day's total counts all of its sessions,
 * and `hidden` says how many are not listed, so the total never looks wrong beside its rows.
 */
export function recentDays<T extends { createdAt: string; actualMinutes: number }>(rows: T[], now: Date, maxDays: number, maxPerDay: number): { label: string; total: number; hidden: number; rows: T[] }[] {
  return groupByDay(rows, now).slice(0, maxDays).map((day) => ({
    label: day.label,
    total: day.rows.reduce((sum, r) => sum + r.actualMinutes, 0),
    hidden: Math.max(0, day.rows.length - maxPerDay),
    rows: day.rows.slice(0, maxPerDay),
  }));
}
