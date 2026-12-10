import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { CreateFolderDto, CustomWordsBulkDto } from './vocabulary.dto.js';
import { SaveVideoLessonDto } from '../media/media.dto.js';

const pipe = new ValidationPipe({ whitelist: true, transform: true });
const run = (metatype: new () => object, body: unknown) => pipe.transform(body, { type: 'body', metatype });

describe('request bodies', () => {
  it('keep what the services read (whitelist strips fields without a decorator)', async () => {
    const folder = await run(CreateFolderDto, { name: 'Travel', color: '#fff', language: 'en', extra: 1 });
    expect(folder).toMatchObject({ name: 'Travel', color: '#fff', language: 'en' });
    expect(folder).not.toHaveProperty('extra');
    const bulk = (await run(CustomWordsBulkDto, { listName: 'A', items: [{ word: 'cat', meaning: 'mèo' }] })) as CustomWordsBulkDto;
    expect(bulk.items[0]).toMatchObject({ word: 'cat', meaning: 'mèo' });
  });

  it('refuse a field that would store megabytes, and a word list that is not a list', async () => {
    await expect(run(CreateFolderDto, { name: 'x'.repeat(201) })).rejects.toMatchObject({ status: 400 });
    await expect(run(CustomWordsBulkDto, { items: 'cat' })).rejects.toMatchObject({ status: 400 });
    await expect(run(CustomWordsBulkDto, { items: Array.from({ length: 5001 }, () => ({ word: 'a' })) })).rejects.toMatchObject({ status: 400 });
    await expect(run(SaveVideoLessonDto, { youtubeVideoId: 'abc', title: 't', transcriptData: 'x'.repeat(1_000_001) })).rejects.toMatchObject({ status: 400 });
  });

  it('accept a saved lesson with a fractional score field the app may send', async () => {
    await expect(run(SaveVideoLessonDto, { youtubeVideoId: 'abc', title: 't', transcriptData: '[]', scoreCorrect: 3, scoreTotal: 5 })).resolves.toBeTruthy();
  });
});

describe('other request bodies', () => {
  it('accept what the app sends', async () => {
    const { MoveWordDto, StudyWordDto, ReanalyzeApplyDto } = await import('./vocabulary.dto.js');
    await expect(run(MoveWordDto, { targetFolderId: null })).resolves.toBeTruthy();
    await expect(run(MoveWordDto, { targetFolderId: 4 })).resolves.toBeTruthy();
    await expect(run(StudyWordDto, { rating: 'good' })).resolves.toMatchObject({ rating: 'good' });
    await expect(run(StudyWordDto, { rating: 3 })).resolves.toMatchObject({ rating: 3 });
    await expect(run(ReanalyzeApplyDto, { itemIds: [1, 2] })).resolves.toBeTruthy();
  });

  it('refuse the wrong type', async () => {
    const { MoveWordDto, ReanalyzeApplyDto, MarkResultDto } = await import('./vocabulary.dto.js');
    const { SubmitTestDto } = await import('../placement-test/placement-test.dto.js');
    const { SessionProgressDto } = await import('../speaking/speaking.dto.js');
    await expect(run(MoveWordDto, { targetFolderId: 'x' })).rejects.toMatchObject({ status: 400 });
    await expect(run(ReanalyzeApplyDto, { itemIds: 'all' })).rejects.toMatchObject({ status: 400 });
    await expect(run(MarkResultDto, { vocabularyId: 1, correct: 'yes' })).rejects.toMatchObject({ status: 400 });
    await expect(run(SubmitTestDto, { answers: [{ questionId: 1 }] })).rejects.toMatchObject({ status: 400 });
    await expect(run(SessionProgressDto, { newIndex: -1 })).rejects.toMatchObject({ status: 400 });
  });
});
