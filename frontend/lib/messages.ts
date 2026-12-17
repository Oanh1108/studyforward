/** The address of a chat with someone met in the community; their name rides along so the page can show it before any message exists. */
export function chatLink(who: { userId: number; name: string; avatar?: string }): string {
  const params = new URLSearchParams({ to: String(who.userId), name: who.name });
  // a picture sent inline (a data URL) is far too long for an address
  if (who.avatar && who.avatar.length < 300 && !who.avatar.startsWith('data:')) params.set('avatar', who.avatar);
  return `/messages?${params}`;
}

/** How long ago, as a person says it: "Vừa xong", "5 phút trước", then the clock time and date. */
export function agoLabel(iso: string, now: Date): string {
  const sent = new Date(iso);
  if (Number.isNaN(sent.getTime())) return '';
  const minutes = Math.floor((now.getTime() - sent.getTime()) / 60_000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  return timeLabel(iso, now);
}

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

export function sameDay(aIso: string, bIso: string): boolean {
  const a = new Date(aIso);
  const b = new Date(bIso);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return false;
  return a.toDateString() === b.toDateString();
}

export function clockLabel(iso: string, now: Date): string {
  const sent = new Date(iso);
  if (Number.isNaN(sent.getTime())) return '';
  const minutes = Math.floor((now.getTime() - sent.getTime()) / 60_000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60 && sent.toDateString() === now.toDateString()) return `${minutes} phút trước`;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(sent.getHours())}:${two(sent.getMinutes())}`;
}

export function dayDividerLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (d.toDateString() === now.toDateString()) return 'Hôm nay';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Hôm qua';
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${two(d.getDate())}/${two(d.getMonth() + 1)}`;
  return d.getFullYear() === now.getFullYear() ? day : `${day}/${d.getFullYear()}`;
}
