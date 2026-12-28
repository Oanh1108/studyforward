/** What a cell of an imported table holds, judged by its content: column order differs from file to file. */

const IPA_CHUNK = String.raw`(?:(?:US|UK)\s*:?\s*)?(?:\/[^\/]+\/|\[[^\]]*[ˈˌːəɪʊɛæɔʌɑɒɜθðʃʒŋ][^\]]*\])`;
const IPA_ONLY = new RegExp(String.raw`^\s*` + IPA_CHUNK + String.raw`(?:[\s,;|-]*` + IPA_CHUNK + String.raw`)*\s*$`, 'i');

/** A transcription and nothing else, e.g. "/ˈhɔːlweɪ/" or "UK /rɪˈsɜːtʃ/, US /ˈriːsɜːrtʃ/". It is never a meaning. */
export const isIpaOnly = (value: string): boolean => IPA_ONLY.test(value);

const POS = 'n|v|adj|adv|a|prep|pron|conj|interj|phr|noun|verb|adjective|adverb|preposition|pronoun|conjunction|interjection|phrase|danh từ|động từ|tính từ|trạng từ|giới từ|đại từ|liên từ|thán từ|cụm từ';
const POS_ONLY = new RegExp(String.raw`^\s*[([]?\s*(?:` + POS + String.raw`)\.?(?:\s*[,/&]\s*(?:` + POS + String.raw`)\.?)*\s*[)\]]?\.?\s*$`, 'i');

/** A part-of-speech tag and nothing else: "n", "(adj)", "danh từ", "n, v". */
export const isPosOnly = (value: string): boolean => POS_ONLY.test(value);

/** Whether most of the filled cells of a column pass the test. */
export function columnIs(rows: string[][], column: number, test: (value: string) => boolean): boolean {
  const cells = rows.map((r) => r[column]?.trim()).filter((c): c is string => !!c);
  return cells.length > 0 && cells.filter(test).length * 2 > cells.length;
}
