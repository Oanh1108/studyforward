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
    return { reached: true, label: 'Đạt mục tiêu', detail: t === g ? 'vừa đủ' : `vượt ${t - g} phút`, percent: 100 };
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
