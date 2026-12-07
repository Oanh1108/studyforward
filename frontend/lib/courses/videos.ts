/** The TOEIC correction videos: what a video is, and how the playlist is arranged. */

export interface CourseVideo {
  id: number;
  title: string;
  testName: string;
  /** 1-7, or 0 for a whole test. */
  part: number;
  description: string;
  youtubeId: string | null;
  fileUrl: string | null;
  watched: boolean;
}

export type SourceKind = 'youtube' | 'upload' | 'link';

export interface VideoForm {
  title: string;
  testName: string;
  part: number;
  description: string;
  source: SourceKind;
  youtube: string;
  fileUrl: string;
}

export const partLabel = (part: number) => (part === 0 ? 'Cả đề' : `Part ${part}`);

export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

export const emptyForm = (testName = ''): VideoForm => ({ title: '', testName, part: 0, description: '', source: 'youtube', youtube: '', fileUrl: '' });

export const formOf = (v: CourseVideo): VideoForm => ({
  title: v.title,
  testName: v.testName,
  part: v.part,
  description: v.description,
  source: v.youtubeId ? 'youtube' : 'link',
  youtube: v.youtubeId ? `https://youtu.be/${v.youtubeId}` : '',
  fileUrl: v.fileUrl ?? '',
});

/** What is still missing, or null when the form can be saved. */
export function formProblem(form: VideoForm): string | null {
  if (!form.title.trim()) return 'Chưa đặt tên video.';
  if (!form.testName.trim()) return 'Chưa nhập tên đề.';
  if (form.source === 'youtube') return form.youtube.trim() ? null : 'Chưa dán link YouTube.';
  if (!form.fileUrl.trim()) return form.source === 'upload' ? 'Chưa chọn file video.' : 'Chưa dán link file video.';
  return /^https:\/\//i.test(form.fileUrl.trim()) ? null : 'Link file video phải bắt đầu bằng https://';
}

/** What is sent to the server: only the chosen source. */
export function toPayload(form: VideoForm) {
  return {
    title: form.title.trim(),
    testName: form.testName.trim(),
    part: form.part,
    description: form.description.trim(),
    ...(form.source === 'youtube' ? { youtube: form.youtube.trim() } : { fileUrl: form.fileUrl.trim() }),
  };
}

/** The list as test headings with their videos, keeping the server's order. */
export function byTest<T extends { testName: string }>(videos: T[]): { testName: string; videos: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const v of videos) groups.set(v.testName, [...(groups.get(v.testName) ?? []), v]);
  return [...groups].map(([testName, list]) => ({ testName, videos: list }));
}

/** Whether an address is a file this site uploaded to its own storage (which can then be deleted with the video). */
export const isOwnUpload = (url: string | null) => !!url && /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/course-videos\//i.test(url);
