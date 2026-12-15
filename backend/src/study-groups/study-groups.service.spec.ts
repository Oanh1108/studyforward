import { beforeEach, describe, expect, it } from 'vitest';
import { FindOperator } from 'typeorm';
import { FocusService } from '../focus/focus.service.js';
import { StudyGroupsService, ONCE_TTL_MS, isOpen } from './study-groups.service.js';

type Row = Record<string, any>;

/** Just enough of a repository: equality, In and IsNull. */
function table(rows: Row[] = []) {
  let next = 1;
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([k, v]) => {
      if (!(v instanceof FindOperator)) return row[k] === v;
      return v.type === 'in' ? (v.value as unknown as unknown[]).includes(row[k]) : row[k] == null;
    });
  const find = async ({ where }: { where?: Row } = {}) => rows.filter((r) => matches(r, where)).map((r) => ({ ...r }));
  return {
    rows,
    find,
    findOne: async (o: { where: Row }) => (await find(o))[0] ?? null,
    count: async (o: { where: Row }) => (await find(o)).length,
    create: (data: Row) => data,
    save: async (data: Row) => {
      const row = { id: next++, createdAt: new Date(), ...data };
      rows.push(row);
      return row;
    },
    update: async (where: Row, change: Row) => rows.filter((r) => matches(r, where)).forEach((r) => Object.assign(r, change)),
    delete: async (where: Row) => {
      for (let i = rows.length - 1; i >= 0; i--) if (matches(rows[i], where)) rows.splice(i, 1);
    },
    createQueryBuilder: () => {
      let address = '';
      const query = {
        select: () => query,
        where: (_: string, p: { address: string }) => ((address = p.address), query),
        getOne: async () => rows.find((r) => r.email.toLowerCase() === address) ?? null,
      };
      return query;
    },
  };
}

const [OWNER, FRIEND, STRANGER] = [1, 2, 3];

describe('StudyGroupsService', () => {
  let service: StudyGroupsService;
  let focus: FocusService;
  let groups: ReturnType<typeof table>;

  beforeEach(() => {
    groups = table();
    const members = table();
    const users = table([
      { id: OWNER, name: 'An', email: 'an@example.com' },
      { id: FRIEND, name: 'Binh', email: 'Binh@example.com' },
      { id: STRANGER, name: 'Chi', email: 'chi@example.com' },
    ]);
    focus = new FocusService(null as any, null as any, members as any, groups as any);
    service = new StudyGroupsService(groups as any, members as any, users as any, focus);
  });

  const make = (extra: object = {}) => service.create(OWNER, { name: 'TOEIC 700', ...extra });
  const join = async (userId: number, code: string) => service.join(userId, code);

  it('lets nobody in until the owner says so', async () => {
    const g = await make();
    await expect(join(FRIEND, g.code)).resolves.toMatchObject({ status: 'pending' });
    await expect(service.detail(FRIEND, g.id)).rejects.toThrow('chưa được duyệt');
    await expect(service.studyIn(FRIEND, g.id)).rejects.toThrow('chưa được duyệt');
    await expect(service.approve(FRIEND, g.id, FRIEND)).rejects.toThrow('trưởng nhóm');
    await service.approve(OWNER, g.id, FRIEND);
    await expect(service.detail(FRIEND, g.id)).resolves.toMatchObject({ group: { isOwner: false } });
  });

  it('shows requests and addresses to the owner only', async () => {
    const g = await make();
    await join(FRIEND, g.code);
    await join(STRANGER, g.code);
    await service.approve(OWNER, g.id, FRIEND);
    expect((await service.detail(OWNER, g.id)).members.find((m) => m.userId === STRANGER)).toMatchObject({ status: 'pending', email: 'ch***@example.com' });
    expect((await service.detail(FRIEND, g.id)).members.map((m) => m.userId)).toEqual([OWNER, FRIEND]);
  });

  it('keeps a refused or removed person out until invited again', async () => {
    const g = await make();
    await join(FRIEND, g.code);
    await service.remove(OWNER, g.id, FRIEND);
    await expect(join(FRIEND, g.code)).rejects.toThrow('chưa cho bạn');
    await service.leave(FRIEND, g.id); // must not wipe the refusal
    await expect(join(FRIEND, g.code)).rejects.toThrow('chưa cho bạn');
    await service.invite(OWNER, g.id, ' binh@EXAMPLE.com ');
    await expect(join(FRIEND, g.code)).resolves.toMatchObject({ status: 'member' });
  });

  it('answers an invitation the same for an address with no account', async () => {
    const g = await make();
    await expect(service.invite(OWNER, g.id, 'nobody@example.com')).resolves.toEqual({ ok: true });
    await expect(service.invite(FRIEND, g.id, 'chi@example.com')).rejects.toThrow('trưởng nhóm');
  });

  it('hides a learner studying in the group from the public room, and keeps them hidden when it closes', async () => {
    const g = await make();
    await join(FRIEND, g.code);
    await service.approve(OWNER, g.id, FRIEND);
    await service.studyIn(FRIEND, g.id);
    const now = Date.now();
    const board = async (id: number) => focus.boardCabin({ id }, { mode: 'cafe' }, now, await focus.scopeOf(id));
    const still = 'data:image/jpeg;base64,AAAA';
    await board(FRIEND);
    await board(STRANGER);
    focus.putFrame(FRIEND, still, now);

    expect(focus.getCabin(STRANGER, undefined, now).map((p) => p.userId)).toEqual([STRANGER]);
    expect(focus.getCabin(OWNER, undefined, now, g.id).map((p) => p.userId)).toEqual([FRIEND]);
    expect(focus.getFrames(false, now)).toEqual([]);
    expect(focus.getFrames(true, now)).toEqual([]); // not even an admin, unless reported
    expect(focus.getFrames(false, now, g.id)).toHaveLength(1);

    await service.end(OWNER, g.id);
    await board(FRIEND);
    expect(focus.getCabin(STRANGER, undefined, now).map((p) => p.userId)).toEqual([STRANGER]);
    await service.studyIn(FRIEND, null);
    await board(FRIEND);
    expect(focus.getCabin(STRANGER, undefined, now)).toHaveLength(2);
  });

  it('tells the size and who is studying to members only', async () => {
    const g = await make();
    await join(FRIEND, g.code);
    await service.studyIn(OWNER, g.id);
    focus.boardCabin({ id: OWNER, name: 'An' }, { mode: 'cafe', targetMinutes: 45, startedAt: Date.now() }, Date.now(), g.id);

    expect((await service.list(OWNER)).groups[0]).toMatchObject({ members: 1, studying: ['An'], waiting: 1 });
    expect((await service.list(FRIEND)).groups[0]).toMatchObject({ members: 0, studying: [] });
  });

  it('closes a one-off room by itself', async () => {
    const g = await make({ kind: 'once' });
    expect(isOpen(groups.rows[0] as any)).toBe(true);
    expect(isOpen(groups.rows[0] as any, Date.now() + ONCE_TTL_MS + 1)).toBe(false);
    groups.rows[0].createdAt = new Date(Date.now() - ONCE_TTL_MS - 1);
    await expect(service.preview(FRIEND, g.code)).rejects.toThrow('không còn hoạt động');
  });

  it('takes only a real Meet link, and hands it to members alone', async () => {
    await expect(make({ media: 'meet', meetLink: 'https://meet.google.com.evil.test/abc-defg-hij' })).rejects.toThrow('Link Google Meet');
    const g = await make({ media: 'meet', meetLink: 'meet.google.com/abc-defg-hij?authuser=0' });
    expect((await service.detail(OWNER, g.id)).group.meetLink).toBe('https://meet.google.com/abc-defg-hij');
    expect(await service.preview(FRIEND, g.code)).not.toHaveProperty('meetLink');
  });
});
