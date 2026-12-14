/** Adds what arrived to what is on screen: each message once, the newer copy winning, oldest first. */
export function mergeMessages<T extends { id: number }>(old: T[], incoming: T[]): T[] {
  if (!incoming.length) return old;
  const byId = new Map(old.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/** "14:05" today, "12/12 14:05" this year, with the year before that. */
export function timeLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const two = (n: number) => String(n).padStart(2, '0');
  const time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  if (d.toDateString() === now.toDateString()) return time;
  const day = `${two(d.getDate())}/${two(d.getMonth() + 1)}`;
  return d.getFullYear() === now.getFullYear() ? `${day} ${time}` : `${day}/${d.getFullYear()}`;
}
