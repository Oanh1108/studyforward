/** What a cell of an imported table holds, judged by its content: column order differs from file to file. */

const IPA_CHUNK = String.raw`(?:(?:US|UK)\s*:?\s*)?(?:\/[^\/]+\/|\[[^\]]*[ˈˌːəɪʊɛæɔʌɑɒɜθðʃʒŋ][^\]]*\])`;
const IPA_ONLY = new RegExp(String.raw`^\s*` + IPA_CHUNK + String.raw`(?:[\s,;|-]*` + IPA_CHUNK + String.raw`)*\s*$`, 'i');

/** A transcription and nothing else, e.g. "/ˈhɔːlweɪ/" or "UK /rɪˈsɜːtʃ/, US /ˈriːsɜːrtʃ/". It is never a meaning. */
export const isIpaOnly = (value: string): boolean => IPA_ONLY.test(value);
