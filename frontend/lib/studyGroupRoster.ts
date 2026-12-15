// One list for the call's "people" panel, so nobody is named twice: whoever is on the line first (in the order given),
// then the members who have not come in. The call knows a person by their user id, written as text.
export interface OnCall { id: string; name: string; mic: boolean }

export function callRoster<M extends { userId: number; name: string }>(onCall: OnCall[], members: M[]) {
  const byId = new Map(members.map((m) => [String(m.userId), m]));
  const live = new Set(onCall.map((p) => p.id));
  return [
    ...onCall.map((p) => ({ key: p.id, name: p.name || byId.get(p.id)?.name || 'Học viên', member: byId.get(p.id), live: p as OnCall | undefined })),
    ...members.filter((m) => !live.has(String(m.userId))).map((m) => ({ key: String(m.userId), name: m.name, member: m as M | undefined, live: undefined as OnCall | undefined })),
  ];
}
