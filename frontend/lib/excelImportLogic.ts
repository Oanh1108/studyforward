import type { ColumnMapping, ParsedExcelRow } from './excelHelper.ts';
import type { BulkImportPayload } from './myVocabApi.ts';
import type { SupportedLanguage } from './languages.ts';
import { columnIs, isIpaOnly, isPosOnly } from './vocabulary/columns.ts';

/** The rules of the word import dialog that do not depend on the screen: pasted-text columns, AI fill-in, the request body. */

/** Column titles for pasted text, which has no header row of its own. */
export function pasteHeaders(maxCols: number, mapping: ColumnMapping = pasteMapping(maxCols)): string[] {
  const titles: [keyof ColumnMapping, string][] = [
    ['word', 'Từ vựng (Word)'], ['meaning', 'Nghĩa (Meaning)'], ['partOfSpeech', 'Từ loại (POS)'],
    ['synonyms', 'Đồng nghĩa (Synonyms)'], ['ipa', 'Phiên âm (IPA)'],
  ];
  return Array.from({ length: maxCols }, (_, i) => titles.find(([field]) => mapping[field] === i)?.[1] ?? `Cột ${i + 1}`);
}

/** Pasted text: word, meaning, part of speech and synonyms are the first four columns, when they exist. */
export function pasteMapping(maxCols: number): ColumnMapping {
  return {
    word: 0,
    meaning: maxCols > 1 ? 1 : -1,
    partOfSpeech: maxCols > 2 ? 2 : -1,
    reading: -1,
    ipa: -1,
    pinyin: -1,
    kana: -1,
    romaji: -1,
    romaja: -1,
    thaiReading: -1,
    example: -1,
    exampleTranslation: -1,
    synonyms: maxCols > 3 ? 3 : -1,
    antonyms: -1,
    folder: -1,
    notes: -1,
  };
}

/**
 * The mapping for pasted rows. Transcription and part-of-speech columns are recognised by what they hold; the meaning
 * and synonyms are then the next columns in order. A table with neither keeps the positional layout above.
 */
export function pasteMappingFromRows(rows: string[][]): ColumnMapping {
  const maxCols = Math.max(0, ...rows.map((r) => r.length));
  const columns = Array.from({ length: maxCols }, (_, i) => i).slice(1);
  const ipa = columns.find((i) => columnIs(rows, i, isIpaOnly)) ?? -1;
  const partOfSpeech = columns.find((i) => columnIs(rows, i, isPosOnly)) ?? -1;
  if (ipa === -1 && partOfSpeech === -1) return pasteMapping(maxCols);
  const [meaning = -1, synonyms = -1] = columns.filter((i) => i !== ipa && i !== partOfSpeech && rows.some((r) => r[i]?.trim()));
  return { ...pasteMapping(maxCols), ipa, partOfSpeech, meaning, synonyms };
}

/** What the AI returns for one word (every field may be missing). */
export interface EnrichmentResult {
  ipa?: string;
  pinyin?: string;
  kana?: string;
  romaji?: string;
  romaja?: string;
  reading?: string;
  thaiReading?: string;
  partOfSpeech?: string;
  synonyms?: string[];
  antonyms?: string[];
  meaning?: string;
  example?: string;
  exampleTranslation?: string;
}

/**
 * Fills the gaps of a row from the AI's answer (it never overwrites something the user already has) and marks what it
 * filled, so the preview can tag it. Changes `row` itself.
 */
export function applyEnrichment(row: ParsedExcelRow, res: EnrichmentResult, opts: { autoEnrich: boolean; aiSuggestMeaning: boolean }): void {
  const { autoEnrich, aiSuggestMeaning } = opts;
  // Enrich POS if missing
  if (autoEnrich && (!row.partOfSpeech || row.partOfSpeech === 'khác') && res.partOfSpeech) {
    row.partOfSpeech = res.partOfSpeech;
    row.isPosEnriched = true;
  }
  // Enrich Synonyms if missing
  if (autoEnrich && row.synonyms.length === 0 && res.synonyms && res.synonyms.length > 0) {
    row.synonyms = res.synonyms;
    row.isSynonymsEnriched = true;
  }
  // Enrich Antonyms if missing
  if (autoEnrich && row.antonyms.length === 0 && res.antonyms && res.antonyms.length > 0) {
    row.antonyms = res.antonyms;
    row.isAntonymsEnriched = true;
  }
  // Enrich Language-specific reading
  if (autoEnrich) {
    if (res.ipa && !row.ipa) row.ipa = res.ipa;
    if (res.pinyin && !row.pinyin) row.pinyin = res.pinyin;
    if (res.kana && !row.kana) row.kana = res.kana;
    if (res.romaji && !row.romaji) row.romaji = res.romaji;
    if (res.romaja && !row.romaja) row.romaja = res.romaja;
    if (res.thaiReading && !row.thaiReading) row.thaiReading = res.thaiReading;
    if (res.reading && !row.reading) row.reading = res.reading;
    row.isReadingEnriched = true;
  }
  // AI Suggest Meaning if missing and enabled
  if (aiSuggestMeaning && !row.meaning && res.meaning) {
    row.meaning = res.meaning;
    row.isMeaningEnriched = true;
    row.isValid = true;
    row.validationError = undefined;
  }
  // Example and example translation if missing
  if (autoEnrich) {
    if (!row.example && res.example) {
      row.example = res.example;
      row.isExampleEnriched = true;
    }
    if (!row.exampleTranslation && res.exampleTranslation) {
      row.exampleTranslation = res.exampleTranslation;
    }
  }
}

/** The body of the import request: only valid rows with a word, each going to the chosen folder (or a new one). */
export function buildImportPayload(
  validRows: ParsedExcelRow[],
  opts: { targetType: 'existing' | 'new'; targetFolderId: number | null; newFolderName: string; language: SupportedLanguage; duplicateStrategy: 'skip' | 'update' | 'keep_both' },
): BulkImportPayload {
  const { targetType, targetFolderId, newFolderName, language, duplicateStrategy } = opts;
  return {
    folderId: targetType === 'existing' ? targetFolderId : null,
    newFolderName: targetType === 'new' ? newFolderName.trim() : undefined,
    language,
    duplicateStrategy,
    items: validRows.map((r) => ({
      word: r.word,
      meaning: r.meaning,
      partOfSpeech: r.partOfSpeech,
      reading: r.reading,
      ipa: r.ipa,
      pinyin: r.pinyin,
      kana: r.kana,
      romaji: r.romaji,
      romaja: r.romaja,
      thaiReading: r.thaiReading,
      synonyms: r.synonyms,
      antonyms: r.antonyms,
      example: r.example,
      exampleTranslation: r.exampleTranslation,
      notes: r.notes,
      folderName: r.folderName || (targetType === 'new' ? newFolderName.trim() : undefined),
    })),
  };
}
