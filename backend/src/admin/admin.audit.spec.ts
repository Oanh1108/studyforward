import { describe, expect, it } from 'vitest';
import { AdminService } from './admin.service.js';

function service() {
  const deletes: Array<{ before: Date }> = [];
  const saved: Array<Record<string, unknown>> = [];
  const logRepo = {
    delete: async (where: { createdAt: { _value: Date } }) => {
      deletes.push({ before: where.createdAt._value });
      return { affected: 4 };
    },
    create: (x: Record<string, unknown>) => x,
    save: async (x: Record<string, unknown>) => {
      saved.push(x);
    },
  };
  const svc = Object.create(AdminService.prototype) as AdminService;
  Object.assign(svc, { logRepo, logger: { error() {} } });
  return { svc, deletes, saved };
}

describe('clearAuditLogs', () => {
  it('only deletes entries older than 90 days and records who did it', async () => {
    const { svc, deletes, saved } = service();
    const now = new Date('2026-12-09T00:00:00Z');
    const out = await svc.clearAuditLogs({ id: 1, email: 'a@x.vn', name: 'A' }, now);
    expect(deletes).toHaveLength(1);
    expect(deletes[0].before.toISOString()).toBe('2026-09-10T00:00:00.000Z');
    expect(out.deleted).toBe(4);
    expect(saved[0]).toMatchObject({ action: 'CLEAR_AUDIT_LOGS', adminEmail: 'a@x.vn' });
    expect(String(saved[0].details)).toContain('"olderThanDays":90');
  });
});
