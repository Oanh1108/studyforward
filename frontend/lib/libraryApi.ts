/** Content an admin manages (listening lessons, speaking sentences, conversation scenarios) and the files that go with it. */
import { upload } from '@vercel/blob/client';
import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';
import type { LibraryChange } from './listening/library.ts';
import { getCourseLanguage, withCourse } from './courseLanguage.ts';
import { AUDIO_TYPES, FILE_TYPES, MAX_AUDIO_BYTES, MAX_FILE_BYTES, isOwnUpload } from './courses/videos.ts';

const UPLOAD_ROUTE = '/api/course-videos/upload';
const token = () => (typeof window === 'undefined' ? '' : getAccessToken() || '');

async function send<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) return res.json() as Promise<T>;
  const data = await res.json().catch(() => null);
  const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
  throw new Error(typeof message === 'string' ? message : 'Yêu cầu thất bại.');
}

export interface ListeningLesson {
  id: number;
  title: string;
  category: string;
  level: string;
  description: string;
  audioUrl: string;
  transcript: string;
  fileUrl: string | null;
  fileName: string | null;
}
export type ListeningLessonForm = Omit<ListeningLesson, 'id'>;

export interface CustomScenario {
  id: string;
  tag: string;
  title: string;
  desc: string;
  level: 'A2' | 'B1' | 'B2';
  role: string;
  goals: [string, string, string];
  custom: true;
}
export interface ScenarioForm {
  tag: string;
  title: string;
  description: string;
  level: 'A2' | 'B1' | 'B2';
  roleLabel: string;
  aiRole: string;
  userRole: string;
  setting: string;
  goals: [string, string, string];
}

export type AdminScenario = ScenarioForm & { id: number };

export interface AdminPrompt {
  id: string;
  topic: string;
  level: string;
  language: string;
  sentence: string;
  ipa: string;
  meaningVi: string;
  hint: string;
  audioUrl: string | null;
  disabled: boolean;
}
export interface PromptForm {
  topic: string;
  level: string;
  sentence: string;
  ipa: string;
  meaningVi: string;
  hint: string;
  audioUrl: string;
  disabled?: boolean;
}

const safeName = (file: File, fallback: string) => file.name.normalize('NFD').replace(/[^\w.-]+/g, '-').slice(-80) || fallback;

async function uploadTo(folder: 'library-audio' | 'library-files', file: File, allowed: string[], max: number, onProgress?: (percent: number) => void) {
  if (!allowed.includes(file.type)) throw new Error('Loại file này không được hỗ trợ.');
  if (file.size > max) throw new Error(`File quá lớn (tối đa ${Math.round(max / 1024 / 1024)} MB).`);
  const blob = await upload(`${folder}/${safeName(file, 'file')}`, file, {
    access: 'public',
    handleUploadUrl: UPLOAD_ROUTE,
    clientPayload: token(),
    multipart: true,
    onUploadProgress: onProgress ? (p) => onProgress(Math.round(p.percentage)) : undefined,
  });
  return blob.url;
}

export type LibraryVideoForm = Omit<LibraryChange, 'id'>;

export const libraryApi = {
  libraryChanges: () => send<LibraryChange[]>(withCourse('/library/videos')),
  saveLibraryVideo: (id: string, form: LibraryVideoForm) => send<LibraryChange>(`/library/videos/${encodeURIComponent(id)}`, 'PUT', { ...form, language: getCourseLanguage() }),
  /** Removes the admin's change: an added video disappears, a ready-made one comes back as it was. */
  resetLibraryVideo: (id: string) => send<{ success: boolean }>(`/library/videos/${encodeURIComponent(id)}`, 'DELETE'),

  listeningLessons: () => send<ListeningLesson[]>(withCourse('/listening-lessons')),
  createLesson: (form: ListeningLessonForm) => send<ListeningLesson>('/listening-lessons', 'POST', { ...form, language: getCourseLanguage() }),
  updateLesson: (id: number, form: ListeningLessonForm) => send<ListeningLesson>(`/listening-lessons/${id}`, 'PATCH', form),
  removeLesson: (id: number) => send<{ success: boolean }>(`/listening-lessons/${id}`, 'DELETE'),

  adminScenarios: () => send<AdminScenario[]>(withCourse('/communication/scenarios/admin')),
  scenarios: () => send<CustomScenario[]>(withCourse('/communication/scenarios')),
  createScenario: (form: ScenarioForm) => send<CustomScenario>('/communication/scenarios', 'POST', { ...form, language: getCourseLanguage() }),
  updateScenario: (id: string, form: ScenarioForm) => send<CustomScenario>(`/communication/scenarios/${id.replace(/^c-/, '')}`, 'PATCH', form),
  removeScenario: (id: string) => send<{ success: boolean }>(`/communication/scenarios/${id.replace(/^c-/, '')}`, 'DELETE'),

  topics: () => send<{ title: string }[]>('/speaking/topics'),
  adminPrompts: (language = 'en') => send<AdminPrompt[]>(`/speaking/admin/prompts?language=${language}`),
  createPrompt: (form: PromptForm) => send<AdminPrompt>('/speaking/admin/prompts', 'POST', { ...form, language: getCourseLanguage() }),
  updatePrompt: (id: string, form: PromptForm) => send<AdminPrompt>(`/speaking/admin/prompts/${encodeURIComponent(id)}`, 'PUT', form),
  removePrompt: (id: string) => send<{ success: boolean }>(`/speaking/admin/prompts/${encodeURIComponent(id)}`, 'DELETE'),

  uploadAudio: (file: File, onProgress?: (percent: number) => void) => uploadTo('library-audio', file, AUDIO_TYPES, MAX_AUDIO_BYTES, onProgress),
  uploadFile: (file: File, onProgress?: (percent: number) => void) => uploadTo('library-files', file, FILE_TYPES, MAX_FILE_BYTES, onProgress),

  /** Frees the storage of an uploaded file; a failure only leaves it behind. Addresses typed in by hand are left alone. */
  async deleteUpload(url: string | null | undefined): Promise<void> {
    if (!url || !isOwnUpload(url)) return;
    await fetch(`${UPLOAD_ROUTE}?url=${encodeURIComponent(url)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token()}` } }).catch(() => {});
  },
};
