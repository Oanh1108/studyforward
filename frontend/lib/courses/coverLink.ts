/** Turns what an admin pastes as a cover into the address of a picture. */

import { extractYouTubeId } from '../youtubeUtils.ts';

/** The picture address to try for a pasted link, or null when it is not a https link at all. */
export function coverFromLink(pasted: string): string | null {
  const text = pasted.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;

  const host = url.hostname.replace(/^www\./, '');
  // a video's page is not a picture, but the video has one
  if (host === 'youtu.be' || host.endsWith('youtube.com')) {
    const id = host === 'img.youtube.com' ? null : extractYouTubeId(text);
    if (id) return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
  }
  // a Drive share link opens a viewer page; this address gives the picture (the file must be shared with the link)
  if (host === 'drive.google.com') {
    const id = url.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id');
    if (id && /^[\w-]+$/.test(id)) return `https://drive.google.com/thumbnail?id=${id}&sz=w1280`;
  }
  return url.href;
}
