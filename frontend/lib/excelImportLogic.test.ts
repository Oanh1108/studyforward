import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyEnrichment, buildImportPayload, pasteHeaders, pasteMapping, pasteMappingFromRows } from './excelImportLogic.ts';

const row = (extra: object = {}) => ({ rowNumber: 1, word: 'ladder', meaning: '', partOfSpeech: '', example: '', synonyms: [], antonyms: [], notes: '', isValid: false, validationError: 'Thiếu nghĩa', ...extra }) as never as Parameters<typeof applyEnrichment>[0];

test('pasted text names its first four columns and numbers the rest', () => {
  assert.deepEqual(pasteHeaders(6), ['Từ vựng (Word)', 'Nghĩa (Meaning)', 'Từ loại (POS)', 'Đồng nghĩa (Synonyms)', 'Cột 5', 'Cột 6']);
  assert.deepEqual(pasteHeaders(0), []);
});

test('pasted text maps only the columns that exist', () => {
  assert.deepEqual([pasteMapping(1).meaning, pasteMapping(1).partOfSpeech, pasteMapping(1).synonyms], [-1, -1, -1]);
  assert.deepEqual([pasteMapping(3).meaning, pasteMapping(3).partOfSpeech, pasteMapping(3).synonyms], [1, 2, -1]);
  assert.deepEqual([pasteMapping(4).meaning, pasteMapping(4).partOfSpeech, pasteMapping(4).synonyms], [1, 2, 3]);
  assert.equal(pasteMapping(2).word, 0);
});

test('enrichment fills gaps and marks them, but never overwrites', () => {
  const r = row({ partOfSpeech: 'khác', example: 'Keep this.' });
  applyEnrichment(r, { partOfSpeech: 'n', synonyms: ['stepladder'], antonyms: ['x'], ipa: '/a/', example: 'New example', exampleTranslation: 'Dịch' }, { autoEnrich: true, aiSuggestMeaning: false });
  assert.equal(r.partOfSpeech, 'n');
  assert.equal(r.isPosEnriched, true);
  assert.deepEqual(r.synonyms, ['stepladder']);
  assert.equal(r.isSynonymsEnriched, true);
  assert.equal(r.ipa, '/a/');
  assert.equal(r.isReadingEnriched, true);
  assert.equal(r.example, 'Keep this.');
  assert.equal(r.isExampleEnriched, undefined);
  assert.equal(r.exampleTranslation, 'Dịch');
});

test('with auto-enrich off only the meaning can be suggested, and that makes the row valid', () => {
  const r = row();
  applyEnrichment(r, { partOfSpeech: 'n', synonyms: ['a'], meaning: 'thang' }, { autoEnrich: false, aiSuggestMeaning: true });
  assert.equal(r.partOfSpeech, '');
  assert.deepEqual(r.synonyms, []);
  assert.equal(r.meaning, 'thang');
  assert.equal(r.isMeaningEnriched, true);
  assert.equal(r.isValid, true);
  assert.equal(r.validationError, undefined);
});

test('an existing meaning is not replaced by the suggestion', () => {
  const r = row({ meaning: 'mine' });
  applyEnrichment(r, { meaning: 'theirs' }, { autoEnrich: false, aiSuggestMeaning: true });
  assert.equal(r.meaning, 'mine');
});

test('the payload targets the chosen folder, or a new one named without outer spaces', () => {
  const rows = [row({ meaning: 'thang', isValid: true }), row({ word: 'x', folderName: 'Own', isValid: true })];
  const existing = buildImportPayload(rows, { targetType: 'existing', targetFolderId: 7, newFolderName: ' ignored ', language: 'en', duplicateStrategy: 'skip' });
  assert.equal(existing.folderId, 7);
  assert.equal(existing.newFolderName, undefined);
  assert.equal(existing.items[0].folderName, undefined);
  assert.equal(existing.items[1].folderName, 'Own');
  const fresh = buildImportPayload(rows, { targetType: 'new', targetFolderId: 7, newFolderName: ' My list ', language: 'en', duplicateStrategy: 'update' });
  assert.equal(fresh.folderId, null);
  assert.equal(fresh.newFolderName, 'My list');
  assert.equal(fresh.duplicateStrategy, 'update');
  assert.equal(fresh.items[0].folderName, 'My list');
  assert.equal(fresh.items[1].folderName, 'Own');
});

test('pasted columns are recognised by content, not only by position', () => {
  const m = pasteMappingFromRows([['Hallway', '/ˈhɔlˌweɪ/', '(n)', 'hành lang'], ['Fold', '/foʊld/', 'v', 'gấp, xếp']]);
  assert.deepEqual([m.ipa, m.partOfSpeech, m.meaning, m.synonyms], [1, 2, 3, -1]);
  // a table with no transcription or tag column keeps the old layout
  const plain = pasteMappingFromRows([['ladder', 'thang'], ['rack', 'giá đỡ']]);
  assert.deepEqual([plain.meaning, plain.ipa], [1, -1]);
});
