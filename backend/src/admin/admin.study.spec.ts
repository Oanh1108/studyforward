import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { AdminService } from './admin.service.js';

const NOW = Date.UTC(2026, 11, 14, 12);
const TODAY = Date.UTC(2026, 11, 14);
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000);

function service() {
  const users = [
    { id: 1, name: 'An', email: 'an@example.test' },
    { id: 2, name: 'Binh', email: 'binh@example.test' },
    { id: 3, name: 'Chi', email: 'chi@example.test' },
  ];
  const query: any = {};
  for (const step of ['select', 'addSelect', 'where', 'groupBy']) query[step] = () => query;
  query.getRawMany = async () => [
    { userId: 1, minutes: '300', sessions: '9', last: hoursAgo(40) },
    { userId: 2, minutes: '50', sessions: '2', last: hoursAgo(1) },
  ];
  const sessions = {
    createQueryBuilder: () => query,
    find: async () => [
      { userId: 2, actualMinutes: 25, createdAt: hoursAgo(1) },
      { userId: 2, actualMinutes: 25, createdAt: hoursAgo(2) },
      { userId: 1, actualMinutes: 60, createdAt: hoursAgo(40) },
      { userId: 1, actualMinutes: 90, createdAt: hoursAgo(24 * 7 + 1) },
    ],
  };
  const userRepo = { find: async () => users };
  const none = {} as any;
  return new AdminService(userRepo as any, none, none, none, none, none, none, { getRepository: () => sessions } as any);
}

describe('AdminService.getStudyReport', () => {
  it('adds up each account and lists who studied today first', async () => {
    const report = await service().getStudyReport({ since: TODAY }, NOW);
    expect(report.summary).toEqual({ learnersToday: 1, minutesToday: 50, minutesWeek: 110 });
    expect(report.users.map((u) => [u.name, u.todayMinutes, u.weekMinutes, u.totalMinutes, u.sessions])).toEqual([
      ['Binh', 50, 50, 50, 2],
      ['An', 0, 60, 300, 9],
      ['Chi', 0, 0, 0, 0],
    ]);
  });

  it('searches by name or email without changing the totals, and keeps the page in range', async () => {
    const report = await service().getStudyReport({ since: TODAY, search: 'AN@', page: 5 }, NOW);
    expect(report.users.map((u) => u.name)).toEqual(['An']);
    expect(report).toMatchObject({ total: 1, page: 1, totalPages: 1, summary: { minutesToday: 50 } });
  });
});
