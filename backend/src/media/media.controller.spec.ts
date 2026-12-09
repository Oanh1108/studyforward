import { describe, expect, it, vi } from 'vitest';
import { MediaController } from './media.controller.js';

const req = { user: { id: 7 } };
const body = { transcript: 'The meeting moved to Friday.', summary: 'Cuộc họp dời sang thứ sáu' };
const controllerWith = (service: object) => new MediaController(service as never);

describe('MediaController limits', () => {
  it('does not spend a grading on a failed one, but still caps the tries', async () => {
    const evaluateSummary = vi.fn().mockRejectedValue(new Error('AI down'));
    const controller = controllerWith({ evaluateSummary });
    for (let i = 0; i < 30; i++) await expect(controller.evaluateSummary(req, body)).rejects.toThrow('AI down');
    await expect(controller.evaluateSummary(req, body)).rejects.toMatchObject({ status: 429 });
    expect(evaluateSummary).toHaveBeenCalledTimes(30);
  });

  it('stops after 15 gradings that succeeded', async () => {
    const controller = controllerWith({ evaluateSummary: vi.fn().mockResolvedValue({ score: 80 }) });
    for (let i = 0; i < 15; i++) await controller.evaluateSummary(req, body);
    await expect(controller.evaluateSummary(req, body)).rejects.toMatchObject({ status: 429 });
  });

  it('refuses what is not a video id, and counts only captions that have to be fetched', () => {
    // the service calls back only when YouTube has to be asked; captions already stored are free
    const fetchTranscript = vi.fn((_id: string, beforeExternalRequest?: () => void) => beforeExternalRequest?.());
    const controller = controllerWith({ fetchTranscript });
    for (const videoId of ['', 'abc', 'a'.repeat(200), 12 as never]) {
      expect(() => controller.fetchTranscript(req, { videoId })).toThrow('Mã video');
    }
    for (let i = 0; i < 20; i++) controller.fetchTranscript(req, { videoId: 'dQw4w9WgXcQ' });
    expect(() => controller.fetchTranscript(req, { videoId: 'dQw4w9WgXcQ' })).toThrow('tải nhiều video');

    const stored = controllerWith({ fetchTranscript: vi.fn() });
    for (let i = 0; i < 100; i++) stored.fetchTranscript(req, { videoId: 'dQw4w9WgXcQ' });
  });

  it('limits how fast lessons are saved, and checks the time of the changes asked for', () => {
    const service = { saveVideoLesson: vi.fn(), getUserVideos: vi.fn(() => 'all'), getUserVideosSince: vi.fn(() => 'changes') };
    const controller = controllerWith(service);
    for (let i = 0; i < 60; i++) controller.saveVideoLesson(req, {} as never);
    expect(() => controller.saveVideoLesson(req, {} as never)).toThrow('quá nhanh');
    expect(controller.getUserVideos(req)).toBe('all');
    expect(controller.getUserVideos(req, '2026-12-09T10:00:00.000Z')).toBe('changes');
    expect(() => controller.getUserVideos(req, 'yesterday-ish')).toThrow('Mốc thời gian');
  });
});
