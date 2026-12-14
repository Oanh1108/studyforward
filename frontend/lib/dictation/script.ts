/** A script as it is studied after listening: its lines, and stretches short enough to have their words explained. */

/** The server explains at most this many characters in one go. */
export const CHUNK_LIMIT = 600;

const SPEAKER = /^[WM]\d?:\s*/;

/** The spoken text of each line, without the "W:" / "M1:" marks. */
export const scriptLines = (script: string): string[] => script.split('\n').map((line) => line.replace(SPEAKER, '').trim()).filter(Boolean);

/** Whole lines together up to the limit; a line longer than that is cut between words. */
export function scriptChunks(lines: readonly string[], limit = CHUNK_LIMIT): string[] {
  const chunks: string[] = [];
  let current = '';
  const add = (piece: string) => {
    if (current && current.length + 1 + piece.length > limit) {
      chunks.push(current);
      current = '';
    }
    current = current ? `${current} ${piece}` : piece;
  };
  for (const line of lines) {
    if (line.length <= limit) add(line);
    else line.split(/\s+/).forEach(add);
  }
  if (current) chunks.push(current);
  return chunks;
}
