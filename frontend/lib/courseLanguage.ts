/** The course (language) being learnt, for API calls made outside React. authContext keeps it in storage. */
const CODES = ['en', 'th', 'ko', 'zh', 'ja'];

export function getCourseLanguage(): string {
  try {
    const saved = typeof window === 'undefined' ? null : window.localStorage.getItem('studyforward_lang');
    return saved && CODES.includes(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
}

/** Adds ?language= to a path of content that differs by course. */
export const withCourse = (path: string) => `${path}${path.includes('?') ? '&' : '?'}language=${getCourseLanguage()}`;
