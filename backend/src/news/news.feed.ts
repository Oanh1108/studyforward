/** Reads the Global Voices feed into plain text. Its articles may be republished with credit (CC BY 3.0). */

export interface NewsArticle {
  id: string;
  title: string;
  url: string;
  author: string;
  /** ISO time, or '' when the feed gives none. */
  date: string;
  topics: string[];
  summary: string;
  /** Cover image URL (https), or '' when the feed gives none. */
  image: string;
  /** Text only: nothing from the feed is ever shown as HTML. */
  paragraphs: string[];
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…' };

const decode = (text: string) =>
  text.replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? whole;
    const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });

const plain = (html: string) => decode(html.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();

/** The text inside a tag, with or without CDATA around it. */
function inside(item: string, tag: string): string[] {
  const found = item.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'));
  return [...found].map((m) => m[1].replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, ''));
}

/** The paragraphs of an article: captions, credits and the "originally published" line are left out. */
export function paragraphsOf(html: string): string[] {
  const body = html
    .split(/<div[^>]*class=['"]gv-rss-footer/)[0]
    .replace(/<(script|style|figure|figcaption|iframe)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<p[^>]*class=['"](?:wp-caption-text|originally-published)['"][\s\S]*?<\/p>/gi, '');
  return [...body.matchAll(/<(p|h[2-4]|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => plain(m[2])).filter((text) => text.length > 1);
}

/** Picks a safe https cover image from the article HTML or RSS media tags. */
function coverImageOf(item: string, content: string): string {
  const fromContent = content.match(/<img\b[^>]*\bsrc=['"](https:\/\/[^'"]+)['"]/i)?.[1];
  const fromMedia = item.match(/<(?:media:content|enclosure)\b[^>]*\burl=['"](https:\/\/[^'"]+)['"]/i)?.[1];
  const url = decode((fromContent ?? fromMedia ?? '').trim());
  return url.startsWith('https://') ? url : '';
}

/** Every item of the feed that has a title, a Global Voices address and something to read. */
export function parseFeed(xml: string): NewsArticle[] {
  const articles: NewsArticle[] = [];
  for (const item of xml.split('<item>').slice(1)) {
    const title = plain(inside(item, 'title')[0] ?? '');
    const url = decode((inside(item, 'link')[0] ?? '').trim());
    const content = inside(item, 'content:encoded')[0] ?? '';
    const paragraphs = paragraphsOf(content);
    if (!title || !url.startsWith('https://globalvoices.org/') || paragraphs.length < 3) continue;
    const when = new Date((inside(item, 'pubDate')[0] ?? '').trim());
    articles.push({
      id: url,
      title,
      url,
      author: plain(inside(item, 'dc:creator')[0] ?? ''),
      date: Number.isNaN(when.getTime()) ? '' : when.toISOString(),
      topics: inside(item, 'category').map(plain).filter((t) => t && !['Feature', 'Weblog', 'English'].includes(t)).slice(0, 3),
      summary: plain(inside(item, 'description')[0] ?? ''),
      image: coverImageOf(item, content),
      paragraphs,
    });
  }
  return articles;
}
