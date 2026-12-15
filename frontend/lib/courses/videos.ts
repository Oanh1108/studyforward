/** The TOEIC correction videos: what a video is, and how the playlist is arranged. */

/** "test" corrects a test; "theory" is a lesson on a topic, whose `testName` is that topic. */
export type VideoKind = 'test' | 'theory';

export const kindOf = (v: { kind?: VideoKind }): VideoKind => (v.kind === 'theory' ? 'theory' : 'test');

export interface CourseVideo {
  id: number;
  kind?: VideoKind;
  title: string;
  testName: string;
  /** 1-7, or 0 for a whole test. */
  part: number;
  description: string;
  youtubeId: string | null;
  fileUrl: string | null;
  coverUrl?: string | null;
  watched: boolean;
  /** Seconds; null while nobody's player has read it. */
  durationSeconds?: number | null;
  /** Where this account stopped; 0 when not started or finished. */
  positionSeconds?: number;
  lastPlayedAt?: string | null;
  /** How many accounts have started or finished it. */
  viewCount?: number;
  /** When an admin added it. */
  createdAt?: string;
  /** Its playlist is open to every account. */
  isPublic?: boolean;
}

export type SourceKind = 'youtube' | 'upload' | 'drive' | 'link';

export interface VideoForm {
  kind: VideoKind;
  title: string;
  testName: string;
  part: number;
  description: string;
  source: SourceKind;
  youtube: string;
  fileUrl: string;
  coverUrl: string;
  /** Read by the form's player from the chosen source; null when it has not (yet). */
  durationSeconds: number | null;
}

export const partLabel = (part: number, kind: VideoKind = 'test') => (part === 0 ? (kind === 'theory' ? 'Chung' : 'Cả đề') : `Part ${part}`);

export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
export const MAX_COVER_BYTES = 4 * 1024 * 1024;
export const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const emptyForm = (testName = '', kind: VideoKind = 'test'): VideoForm => ({ kind, title: '', testName, part: 0, description: '', source: 'youtube', youtube: '', fileUrl: '', coverUrl: '', durationSeconds: null });

export const formOf = (v: CourseVideo): VideoForm => ({
  kind: kindOf(v),
  title: v.title,
  testName: v.testName,
  part: v.part,
  description: v.description,
  source: v.youtubeId ? 'youtube' : driveFileId(v.fileUrl) ? 'drive' : 'link',
  youtube: v.youtubeId ? `https://youtu.be/${v.youtubeId}` : '',
  fileUrl: v.fileUrl ?? '',
  coverUrl: v.coverUrl ?? '',
  durationSeconds: null,
});

/** What is still missing, or null when the form can be saved. */
export function formProblem(form: VideoForm): string | null {
  if (!form.title.trim()) return 'Chưa đặt tên video.';
  if (!form.testName.trim()) return form.kind === 'theory' ? 'Chưa nhập chủ đề.' : 'Chưa nhập tên đề.';
  if (form.source === 'youtube') return form.youtube.trim() ? null : 'Chưa dán link YouTube.';
  if (!form.fileUrl.trim()) return form.source === 'upload' ? 'Chưa chọn file video.' : form.source === 'drive' ? 'Chưa dán link Google Drive.' : 'Chưa dán link file video.';
  if (form.source === 'drive') return driveFileId(form.fileUrl) ? null : 'Link Google Drive không đúng. Dạng đúng: https://drive.google.com/file/d/.../view';
  return /^https:\/\//i.test(form.fileUrl.trim()) ? null : 'Link file video phải bắt đầu bằng https://';
}

/** What is sent to the server: only the chosen source. */
export function toPayload(form: VideoForm) {
  return {
    kind: form.kind,
    title: form.title.trim(),
    testName: form.testName.trim(),
    part: form.part,
    description: form.description.trim(),
    coverUrl: form.coverUrl,
    ...(form.durationSeconds ? { durationSeconds: form.durationSeconds } : {}),
    ...(form.source === 'youtube' ? { youtube: form.youtube.trim() } : { fileUrl: form.fileUrl.trim() }),
  };
}

/** 24:15, or 1:02:15 past an hour. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

type Played = Pick<CourseVideo, 'watched' | 'durationSeconds' | 'positionSeconds'>;

/** Started and not finished. */
export const isStarted = (v: Played) => !v.watched && (v.positionSeconds ?? 0) > 0;

/** How far through, 0 to 1, or null when there is nothing to draw. */
export const playedShare = (v: Played) => (isStarted(v) && v.durationSeconds ? Math.min(1, v.positionSeconds! / v.durationSeconds) : null);

/** The line under a video's name. */
export function progressText(v: Played): string {
  if (v.watched) return 'Đã xem';
  if (!isStarted(v)) return 'Chưa xem';
  if (!v.durationSeconds) return `Đang xem dở ở ${clock(v.positionSeconds!)}`;
  return `Còn ${Math.max(1, Math.ceil((v.durationSeconds - v.positionSeconds!) / 60))} phút`;
}

/** The unfinished videos, the one played last first. */
export const toContinue = <T extends Played & { lastPlayedAt?: string | null }>(videos: T[], most = 3): T[] =>
  videos.filter(isStarted).sort((a, b) => Date.parse(b.lastPlayedAt ?? '') - Date.parse(a.lastPlayedAt ?? '') || 0).slice(0, most);

/** The year written in a test's name ("2026 - TEST 1"), or "Khác" when there is none. */
export const yearOf = (testName: string) => testName.match(/20\d\d/)?.[0] ?? 'Khác';

/** The years present, newest first, with "Khác" last. */
export const yearsOf = (videos: { testName: string }[]) =>
  [...new Set(videos.map((v) => yearOf(v.testName)))].sort((a, b) => (a === 'Khác' ? 1 : b === 'Khác' ? -1 : Number(b) - Number(a)));

/** The list as test headings with their videos, keeping the server's order. */
export function byTest<T extends { testName: string }>(videos: T[]): { testName: string; videos: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const v of videos) groups.set(v.testName, [...(groups.get(v.testName) ?? []), v]);
  return [...groups].map(([testName, list]) => ({ testName, videos: list }));
}

/** A cover drawn by the app (not a picture the admin chose): it is drawn again when the details on it change. */
export const isAutoCover = (url: string) => /\/course-covers\/auto[-.]/.test(url);

/** The gradients a drawn cover can have; "ink" is the colour of the part badge's text. */
export const COVER_COLORS = [
  { name: 'Xanh dương', from: '#4f7cff', to: '#4338ca', ink: '#4338ca' },
  { name: 'Tím', from: '#a855f7', to: '#6d28d9', ink: '#6d28d9' },
  { name: 'Hồng', from: '#f472b6', to: '#be185d', ink: '#be185d' },
  { name: 'Cam', from: '#fb923c', to: '#c2410c', ink: '#c2410c' },
  { name: 'Xanh lá', from: '#34d399', to: '#047857', ink: '#047857' },
  { name: 'Xanh ngọc', from: '#22d3ee', to: '#0e7490', ink: '#0e7490' },
  { name: 'Xám đêm', from: '#475569', to: '#0f172a', ink: '#0f172a' },
];

/** One colour for all the videos of a test. */
export const colorOfTest = (testName: string) => [...testName.trim().toLowerCase()].reduce((sum, char) => sum + char.charCodeAt(0), 0) % COVER_COLORS.length;

/** The colour a drawn cover was made with, read from its file name; null when unknown. */
export const colorOfCover = (url: string) => {
  const found = url.match(/\/course-covers\/auto-c(\d)/);
  return found && Number(found[1]) < COVER_COLORS.length ? Number(found[1]) : null;
};

/** Any colour but the current one; pick is a number from 0 up to 1. */
export const otherColor = (current: number | null, pick = Math.random()) =>
  current === null ? Math.floor(pick * COVER_COLORS.length) : (current + 1 + Math.floor(pick * (COVER_COLORS.length - 1))) % COVER_COLORS.length;

/** What a drawn cover shows. */
export const coverText = (form: { title: string; testName: string; part: number; kind?: VideoKind }) => ({
  title: form.title.trim(),
  testName: form.testName.trim(),
  part: form.kind === 'theory' && form.part === 0 ? 'Lý thuyết' : partLabel(form.part),
});

/** Whether an address is a file this site uploaded to its own storage (which can then be deleted with the video). */
export const isOwnUpload = (url: string | null) => !!url && /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/(course-(videos|covers)|library-(audio|files))\//i.test(url);

/** Recordings and downloadable files an admin adds to the listening, speaking and conversation lessons. */
export const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
export const AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/webm'];
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'application/zip',
  'image/jpeg',
  'image/png',
  'image/webp',
];

/** The videos test by test (tests keep the server's order), and within a test by part, then by title read as numbers. */
export function inTestOrder<T extends { testName: string; part: number; title: string }>(videos: T[]): T[] {
  return byTest(videos).flatMap((g) => [...g.videos].sort((a, b) => a.part - b.part || a.title.localeCompare(b.title, 'vi', { numeric: true })));
}

/** The question numbers in a title ("Chữa câu 161 - 175" gives "161–175"), for the cover; null when it names none. */
export function questionRange(title: string): string | null {
  const found = title.match(/câu\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?/i);
  return found ? (found[2] ? `${found[1]}–${found[2]}` : found[1]) : null;
}

/** No part and no question numbers: a lesson on a grammar topic, not a test paper. */
export const isTopic = (v: { part: number; title: string }) => v.part === 0 && !questionRange(v.title);

/** Under its topic's heading a lesson need not repeat the topic: "Mệnh đề quan hệ (Part 2)" reads "Phần 2". */
export function lessonLabel(title: string, topic: string): string {
  if (!title.toLowerCase().startsWith(topic.trim().toLowerCase())) return title;
  const rest = title.slice(topic.trim().length).replace(/^[\s\-–—:·(]+|[\s)]+$/g, '');
  const part = rest.match(/^(?:part|phần)\s*(\d+)$/i);
  return part ? `Phần ${part[1]}` : rest || title;
}

/** For a title that only names question numbers, the part says more: the numbers are already on the cover. */
export function skillLine(v: { title: string; part: number }): string | null {
  if (v.part < 1 || v.part > 7 || !/^\s*(chữa\s+)?câu\s*\d{1,3}(\s*[-–—]\s*\d{1,3})?\s*$/i.test(v.title)) return null;
  return `Part ${v.part}`;
}

/** "2023 - TEST 3" and "2023 - Test 6" read the same way in a heading; any other name is left as it was typed. */
export function testHeading(testName: string): string {
  const found = testName.match(/^\s*(20\d\d)\s*[-–—·]\s*test\s*(\d+)\s*$/i);
  return found ? `${found[1]} · Test ${found[2]}` : testName;
}

/** The id of a Google Drive file in a share link (drive.google.com/file/d/ID/view, ...open?id=ID), or null. */
export function driveFileId(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = /^https:\/\/(?:drive|docs)\.google\.com\/(?:file\/d\/|open\?(?:[^#]*&)?id=|uc\?(?:[^#]*&)?id=)([\w-]{10,})/i.exec(url.trim());
  return m ? m[1] : null;
}

/** "0 lượt xem", "982 lượt xem", "1,2 N lượt xem" (N is a thousand, as on YouTube). */
export function viewsLabel(count: number | undefined): string {
  const n = count ?? 0;
  if (n < 1000) return `${n} lượt xem`;
  const thousands = Math.round(n / 100) / 10;
  return `${String(thousands).replace('.', ',')} N lượt xem`;
}
