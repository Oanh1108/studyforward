import { describe, expect, it, vi } from 'vitest';
import { DAILY_XP_CAP, LeaderboardService, periodRange, publicAvatar } from './leaderboard.service.js';

// Wednesday 9 December 2026, noon in Vietnam
const NOW = Date.parse('2026-12-09T05:00:00Z');
const user = (id: number, name: string, more: object = {}) => ({ id, name, role: 'user', xpPoints: id * 10, totalHours: 1, streakDays: 3, lastActiveDate: '2026-12-09', isLocked: false, hideFromLeaderboard: false, avatar: '', ...more });
const log = (userId: number, date: string, xpEarned: number, minutes = 5) => ({ userId, date, xpEarned, minutes });

function service(people: object[], logs: ReturnType<typeof log>[]) {
  const users = { find: vi.fn(async () => people), update: vi.fn() };
  const activity = {
    find: vi.fn(async ({ where }: any) => logs.filter((l) => l.date >= where.date.value[0] && l.date <= where.date.value[1])),
  };
  return { board: new LeaderboardService(users as never, activity as never), users };
}

describe('periodRange', () => {
  it('runs Monday to Sunday, or the whole month', () => {
    expect(periodRange('week', '2026-12-09')).toEqual(['2026-12-07', '2026-12-13']);
    expect(periodRange('month', '2027-02-10')).toEqual(['2027-02-01', '2027-02-28']);
  });
});

describe('publicAvatar', () => {
  it('passes on only pictures from places we trust', () => {
    const own = 'https://api.example.test';
    for (const url of [`${own}/uploads/avatars/a.png`, 'https://lh3.googleusercontent.com/a/x', '/uploads/avatars/a.png']) expect(publicAvatar(url, own)).toBe(url);
    for (const url of ['https://tracker.test/p.gif', 'https://googleusercontent.com.evil.test/a', 'javascript:alert(1)', '']) expect(publicAvatar(url, own)).toBe('');
  });
});

describe('leaderboard', () => {
  const people = [
    user(1, 'An'),
    user(2, 'binh@example.com'),
    user(3, 'Chi', { lastActiveDate: '2026-12-01' }),
    user(4, 'Quản trị', { role: 'admin' }),
    user(5, 'Khóa', { isLocked: true }),
    user(6, 'Ẩn', { hideFromLeaderboard: true }),
  ];
  const logs = [log(1, '2026-12-07', 40), log(1, '2026-12-06', 999), log(2, '2026-12-08', 100), log(3, '2026-12-09', 60), log(4, '2026-12-09', 900), log(5, '2026-12-09', 900), log(6, '2026-12-09', 900)];

  it('ranks this week only, without admins, locked or hidden accounts', async () => {
    const result = await service(people, logs).board.board(1, 'week', NOW);
    expect(result.top.map((s) => [s.rank, s.name, s.xp])).toEqual([[1, 'binh', 100], [2, 'Chi', 60], [3, 'An', 40]]);
    expect(result.me).toMatchObject({ rank: 3, xp: 40, next: { name: 'Chi', xp: 21 } });
    expect(result.endsOn).toBe('2026-12-13');
  });

  it('never publishes ids or email addresses', async () => {
    const result = await service(people, logs).board.board(1, 'week', NOW);
    expect(JSON.stringify(result)).not.toContain('@');
    expect(Object.keys(result.top[0]).sort()).toEqual(['avatar', 'isMe', 'minutes', 'name', 'rank', 'streak', 'xp']);
    expect(result.top.find((s) => s.name === 'Chi')?.streak).toBe(0);
  });

  it('does not let one frantic day count past the cap', async () => {
    const result = await service([user(1, 'An')], [log(1, '2026-12-09', 100_000)]).board.board(1, 'week', NOW);
    expect(result.top[0].xp).toBe(DAILY_XP_CAP);
  });

  it('tells a hidden learner their points without ranking them', async () => {
    const result = await service(people, logs).board.board(6, 'week', NOW);
    expect(result.me).toMatchObject({ rank: null, xp: DAILY_XP_CAP, hidden: true, next: null });
    expect(result.top.some((s) => s.isMe)).toBe(false);
  });
});
