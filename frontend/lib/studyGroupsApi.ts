import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';
import type { CabinPassenger } from './focusApi.ts';

export type GroupKind = 'fixed' | 'once';
export type GroupMedia = 'quiet' | 'call' | 'meet';
export type MemberStatus = 'pending' | 'invited' | 'member' | 'removed';

export interface GroupSummary {
  id: number;
  name: string;
  /** What the share link carries. */
  code: string;
  kind: GroupKind;
  media: GroupMedia;
  isOwner: boolean;
}

export interface GroupList {
  /** members and studying (names) are filled only for a group the learner is already in. */
  groups: (GroupSummary & { status: MemberStatus; waiting: number; members: number; studying: string[] })[];
  /** The group the learner is studying in, if not the public room; open is false once it closed or they were removed. */
  active: { groupId: number; name: string; open: boolean } | null;
  callEnabled: boolean;
}

export interface GroupMember {
  userId: number;
  name: string;
  email?: string;
  status: MemberStatus;
  isOwner: boolean;
}

export interface GroupDetail {
  group: GroupSummary & { meetLink: string };
  members: GroupMember[];
  /** Whether the viewer is seen by this group, not by the public room. */
  studyingHere: boolean;
  learners: (CabinPassenger & { isMe?: boolean })[];
  callEnabled: boolean;
}

export interface GroupPreview {
  id: number;
  name: string;
  kind: GroupKind;
  media: GroupMedia;
  ownerName: string;
  status: MemberStatus | null;
}

/** Calls the server; a refusal is thrown with the server's own Vietnamese message. */
async function call<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(`${API_BASE}/api/study-groups${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    if (res.status === 429) throw new Error('Bạn thao tác hơi nhanh, thử lại sau một phút.');
    const answer = await res.json().catch(() => null);
    const message = Array.isArray(answer?.message) ? answer.message[0] : answer?.message;
    throw new Error(message || 'Không làm được, hãy thử lại.');
  }
  return res.json();
}

export interface GroupDraft {
  name: string;
  kind: GroupKind;
  media: GroupMedia;
  meetLink: string;
}

export const studyGroupsApi = {
  list: () => call<GroupList>(''),
  create: (draft: GroupDraft) => call<GroupSummary>('', 'POST', draft),
  preview: (code: string) => call<GroupPreview>(`/code/${encodeURIComponent(code)}`),
  join: (code: string) => call<{ id: number; status: MemberStatus }>(`/code/${encodeURIComponent(code)}/join`, 'POST'),
  detail: (id: number) => call<GroupDetail>(`/${id}`),
  update: (id: number, change: Partial<GroupDraft>) => call(`/${id}`, 'PATCH', change),
  end: (id: number) => call(`/${id}/end`, 'POST'),
  invite: (id: number, email: string) => call(`/${id}/invite`, 'POST', { email }),
  approve: (id: number, userId: number) => call(`/${id}/members/${userId}/approve`, 'POST'),
  remove: (id: number, userId: number) => call(`/${id}/members/${userId}/remove`, 'POST'),
  leave: (id: number) => call(`/${id}/leave`, 'POST'),
  studyIn: (id: number) => call(`/${id}/study`, 'POST'),
  studyPublic: () => call('/study/off', 'POST'),
  callPass: (id: number) => call<{ url: string; token: string }>(`/${id}/call-token`, 'POST'),
};
