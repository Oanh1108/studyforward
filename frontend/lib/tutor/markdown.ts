/** Just enough Markdown for the tutor's answers. Parsed into data and drawn as elements, never as HTML. */
export type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; level: number; text: string }
  | { type: 'list'; ordered: boolean; start: number; items: string[] }
  | { type: 'code'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'table'; head: string[]; rows: string[][] };

export type Inline = { type: 'text' | 'bold' | 'italic' | 'code'; text: string } | { type: 'link'; text: string; href: string };

const BULLET = /^\s*[-*+•]\s+(.*)$/;
const NUMBER = /^\s*(\d{1,3})[.)]\s+(.*)$/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith('```')) {
      flush();
      const code: string[] = [];
      // an unfinished block is still being streamed: show what has arrived
      for (i++; i < lines.length && !lines[i].trim().startsWith('```'); i++) code.push(lines[i]);
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }
    if (!line.trim() || /^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      continue;
    }
    const heading = line.match(HEADING);
    if (heading) {
      flush();
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] });
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && lines[i + 1].includes('|') && DIVIDER.test(lines[i + 1])) {
      flush();
      const head = cells(line);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].includes('|'); i++) rows.push(cells(lines[i]));
      i--;
      blocks.push({ type: 'table', head, rows });
      continue;
    }
    if (line.startsWith('>')) {
      flush();
      const quote: string[] = [];
      for (; i < lines.length && lines[i].startsWith('>'); i++) quote.push(lines[i].replace(/^>\s?/, ''));
      i--;
      blocks.push({ type: 'quote', text: quote.join('\n') });
      continue;
    }
    const bullet = line.match(BULLET);
    const number = bullet ? null : line.match(NUMBER);
    if (bullet || number) {
      flush();
      const ordered = !bullet;
      const last = blocks[blocks.length - 1];
      const item = bullet ? bullet[1] : number![2];
      if (last?.type === 'list' && last.ordered === ordered) last.items.push(item);
      else blocks.push({ type: 'list', ordered, start: number ? Number(number[1]) : 1, items: [item] });
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return blocks;
}

const INLINE = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\*[^*\s][^*\n]*\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

export function parseInline(text: string): Inline[] {
  return text
    .split(INLINE)
    .filter(Boolean)
    .map((part): Inline => {
      let m: RegExpMatchArray | null;
      if ((m = part.match(/^(?:\*\*|__)([\s\S]+)(?:\*\*|__)$/))) return { type: 'bold', text: m[1] };
      if ((m = part.match(/^`([^`]+)`$/))) return { type: 'code', text: m[1] };
      if ((m = part.match(/^\*([^*]+)\*$/))) return { type: 'italic', text: m[1] };
      if ((m = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/))) return { type: 'link', text: m[1], href: m[2] };
      return { type: 'text', text: part };
    });
}

/** The words only, for reading aloud: no stars, pipes or hashes. */
export function plainText(source: string): string {
  const words = (s: string) => parseInline(s).map((p) => p.text).join('');
  return parseMarkdown(source)
    .map((b) => {
      if (b.type === 'code') return b.text;
      if (b.type === 'list') return b.items.map(words).join('. ');
      if (b.type === 'table') return [b.head, ...b.rows].map((r) => r.map(words).join(', ')).join('. ');
      return words(b.text);
    })
    .join('\n');
}

/** For the clipboard: the words with their lines and list marks, without the stars and hashes. */
export function copyText(source: string): string {
  const words = (s: string) => parseInline(s).map((p) => p.text).join('');
  return parseMarkdown(source)
    .map((b) => {
      if (b.type === 'code') return b.text;
      if (b.type === 'list') return b.items.map((item, i) => `${b.ordered ? `${b.start + i}.` : '-'} ${words(item)}`).join('\n');
      if (b.type === 'table') return [b.head, ...b.rows].map((r) => r.map(words).join('\t')).join('\n');
      return words(b.text);
    })
    .join('\n\n');
}
