export interface MusicTrack {
  id: string;
  title: string;
}

export type HolidayMusic = Record<string, MusicTrack[]>;

/** Holidays that can have their own music (not the "auto" / "default" modes). */
export const HOLIDAY_IDS = [
  'new_year_2027',
  'tet_2027',
  'womens_day_2027',
  'reunification_2027',
  'national_day_2027',
  'mid_autumn_2027',
  'teachers_day_2027',
  'christmas_2027',
] as const;

export const MAX_TRACKS_PER_HOLIDAY = 30;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** Keeps only known holidays, well-formed YouTube ids and no duplicates; titles are trimmed. */
export function sanitizeMusic(raw: unknown): HolidayMusic {
  const out: HolidayMusic = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const holiday of HOLIDAY_IDS) {
    const list = (raw as Record<string, unknown>)[holiday];
    if (!Array.isArray(list)) continue;
    const seen = new Set<string>();
    const tracks: MusicTrack[] = [];
    for (const item of list) {
      const id = typeof item?.id === 'string' ? item.id.trim() : '';
      if (!YOUTUBE_ID.test(id) || seen.has(id)) continue;
      seen.add(id);
      const title = typeof item?.title === 'string' ? item.title.trim().slice(0, 140) : '';
      tracks.push({ id, title: title || id });
      if (tracks.length >= MAX_TRACKS_PER_HOLIDAY) break;
    }
    out[holiday] = tracks;
  }
  return out;
}

/** Pulls the video id out of a YouTube link (watch, share, embed, shorts) or a bare id. */
export function parseYoutubeId(input: string): string | null {
  const text = (input ?? '').trim();
  if (YOUTUBE_ID.test(text)) return text;
  try {
    const url = new URL(text);
    const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'music.youtube.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else {
        const m = /^\/(embed|shorts|live)\/([^/?]+)/.exec(url.pathname);
        id = m ? m[2] : null;
      }
    }
    return id && YOUTUBE_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}
