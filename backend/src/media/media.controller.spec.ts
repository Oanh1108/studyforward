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

  it('limits caption requests and refuses what is not a video id', () => {
    const fetchTranscript = vi.fn();
    const controller = controllerWith({ fetchTranscript });
    for (const videoId of ['', 'abc', 'a'.repeat(200), 12 as never]) {
      expect(() => controller.fetchTranscript(req, { videoId })).toThrow('Mã video');
    }
    for (let i = 0; i < 30; i++) controller.fetchTranscript(req, { videoId: 'dQw4w9WgXcQ' });
    expect(() => controller.fetchTranscript(req, { videoId: 'dQw4w9WgXcQ' })).toThrow('tải nhiều video');
    expect(fetchTranscript).toHaveBeenCalledTimes(30);
  });
});
