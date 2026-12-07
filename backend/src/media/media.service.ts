import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserVideoLesson, YoutubeTranscriptCache } from './media.entity.js';
import {
  YoutubeTranscript,
  YoutubeTranscriptDisabledError,
  YoutubeTranscriptNotAvailableError,
  YoutubeTranscriptNotAvailableLanguageError,
  YoutubeTranscriptVideoUnavailableError,
} from 'youtube-transcript';
import { cleanCaptions, fetchViaSupadata, groupIntoSegments, toMilliseconds, type RawTranscriptItem, type TranscriptSegment } from './youtube-transcript.util.js';

export type TranscriptErrorCode = 'NO_CAPTIONS' | 'VIDEO_UNAVAILABLE' | 'BLOCKED';

/** Tells "this video has no captions" apart from "YouTube refused our server", which need different advice. */
export function describeTranscriptError(error: unknown): { message: string; code: TranscriptErrorCode } {
  if (
    error instanceof YoutubeTranscriptDisabledError ||
    error instanceof YoutubeTranscriptNotAvailableError ||
    error instanceof YoutubeTranscriptNotAvailableLanguageError
  ) {
    return { code: 'NO_CAPTIONS', message: 'Video này không có phụ đề tiếng Anh để lấy tự động.' };
  }
  if (error instanceof YoutubeTranscriptVideoUnavailableError) {
    return { code: 'VIDEO_UNAVAILABLE', message: 'Không tìm thấy video này, hoặc video bị giới hạn nên không lấy được phụ đề.' };
  }
  return {
    code: 'BLOCKED',
    message: 'YouTube đang từ chối yêu cầu lấy phụ đề từ máy chủ (thường gặp khi máy chủ nằm trên dịch vụ cloud).',
  };
}

const MAX_TRANSCRIPT_CHARS = 1_000_000;
const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const FALLBACK_RETRY_MS = 10 * 60 * 1000;
// Rows stored before the language was asked for may hold any language, so English captions get their own key.
const cacheKey = (videoId: string) => `en:${videoId}`;

/**
 * Without a language the library takes the video's first caption track, which is often Arabic or Albanian.
 * It only matches codes exactly, so a video with just "en-GB" is asked again with the code it reports.
 */
async function fetchEnglishCaptions(videoId: string) {
  try {
    return await YoutubeTranscript.fetchTranscript(videoId, { lang: 'en' });
  } catch (error) {
    if (!(error instanceof YoutubeTranscriptNotAvailableLanguageError)) throw error;
    const variant = /Available languages: (.*)$/.exec(error.message)?.[1].split(', ').find((code) => code.startsWith('en-'));
    if (!variant) throw error;
    return YoutubeTranscript.fetchTranscript(videoId, { lang: variant });
  }
}

@Injectable()
export class MediaService {
  /** Lookups in progress, so people asking for the same video at the same time share one request. */
  private readonly pendingTranscripts = new Map<string, Promise<TranscriptSegment[]>>();
  /** Videos the paid transcript service just failed on, and when it may be asked again. */
  private readonly fallbackRetryAt = new Map<string, number>();

  constructor(
    @InjectRepository(UserVideoLesson)
    private mediaRepo: Repository<UserVideoLesson>,
    @InjectRepository(YoutubeTranscriptCache)
    private transcriptCacheRepo: Repository<YoutubeTranscriptCache>,
  ) {}

  async getUserVideos(userId: number) {
    return this.mediaRepo.find({ where: { userId }, order: { updatedAt: 'DESC' } });
  }

  async getVideo(userId: number, id: number) {
    const video = Number.isInteger(id) ? await this.mediaRepo.findOne({ where: { id, userId } }) : null;
    if (!video) throw new NotFoundException('Video lesson not found');
    return video;
  }

  async saveVideoLesson(userId: number, data: { youtubeVideoId: string; title: string; transcriptData: string; scoreCorrect?: number; scoreTotal?: number }) {
    // Not validated upstream, and TypeORM drops an undefined condition: without this check a request with no video id
    // would overwrite whichever lesson of this user came first.
    const youtubeVideoId = data?.youtubeVideoId;
    if (typeof youtubeVideoId !== 'string' || !/^[\w-]{11}$/.test(youtubeVideoId)) throw new BadRequestException('Mã video không hợp lệ.');
    const transcriptData = typeof data.transcriptData === 'string' ? data.transcriptData : '';
    if (transcriptData.length > MAX_TRANSCRIPT_CHARS) throw new BadRequestException('Phụ đề quá dài để lưu.');
    const title = typeof data.title === 'string' ? data.title.trim().slice(0, 200) : '';
    const count = (v: unknown) => (Number.isFinite(v) ? Math.min(Math.max(Math.round(v as number), 0), 100000) : undefined);
    const scoreTotal = count(data.scoreTotal);
    const sentCorrect = count(data.scoreCorrect);
    const scoreCorrect = sentCorrect === undefined || scoreTotal === undefined ? sentCorrect : Math.min(sentCorrect, scoreTotal);

    let video = await this.mediaRepo.findOne({ where: { userId, youtubeVideoId } });
    if (video) {
      video.title = title || video.title;
      video.transcriptData = transcriptData || video.transcriptData;
      if (scoreCorrect !== undefined) video.scoreCorrect = scoreCorrect;
      if (scoreTotal !== undefined) video.scoreTotal = scoreTotal;
    } else {
      video = this.mediaRepo.create({
        userId,
        youtubeVideoId,
        title: title || 'YouTube Practice',
        transcriptData,
        scoreCorrect: scoreCorrect ?? 0,
        scoreTotal: scoreTotal ?? 0,
      });
    }
    return this.mediaRepo.save(video);
  }

  async deleteVideoLesson(userId: number, id: number) {
    if (!Number.isInteger(id)) throw new NotFoundException('Video lesson not found');
    await this.mediaRepo.delete({ id, userId });
    return { success: true };
  }

  async fetchTranscript(videoId: string) {
    // The body is not validated upstream, and TypeORM drops an undefined condition: the cache would answer
    // with some other video's captions.
    if (typeof videoId !== 'string' || !videoId.trim()) throw new BadRequestException('Thiếu mã video.');

    let pending = this.pendingTranscripts.get(videoId);
    if (!pending) {
      pending = this.loadTranscript(videoId).finally(() => this.pendingTranscripts.delete(videoId));
      this.pendingTranscripts.set(videoId, pending);
    }
    return { success: true, segments: await pending };
  }

  private async loadTranscript(videoId: string): Promise<TranscriptSegment[]> {
    const cached = await this.readCache(videoId);
    if (cached && Date.now() - cached.updatedAt.getTime() < CACHE_MAX_AGE_MS) return cached.segmentsJson;

    // Nothing stored, or old enough that the uploader may have corrected the captions since.
    let segments: TranscriptSegment[];
    try {
      segments = await this.requestTranscript(videoId);
    } catch (error) {
      if (cached) return cached.segmentsJson; // old captions are better than none
      throw error;
    }
    if (segments.length === 0) return cached?.segmentsJson ?? segments;
    await this.writeCache(videoId, segments);
    return segments;
  }

  // The cache only saves requests: if the database cannot be used, the lesson still has to work.
  private async readCache(videoId: string): Promise<YoutubeTranscriptCache | null> {
    try {
      const row = await this.transcriptCacheRepo.findOne({ where: { videoId: cacheKey(videoId) } });
      return row && Array.isArray(row.segmentsJson) && row.segmentsJson.length > 0 ? row : null;
    } catch (error) {
      console.error(`[youtube transcript] cache read failed for ${videoId}:`, error instanceof Error ? error.message : error);
      return null;
    }
  }

  private async writeCache(videoId: string, segments: TranscriptSegment[]) {
    try {
      // Upsert: another server instance may have stored this video in the meantime.
      await this.transcriptCacheRepo.upsert({ videoId: cacheKey(videoId), segmentsJson: segments }, ['videoId']);
    } catch (error) {
      console.error(`[youtube transcript] cache write failed for ${videoId}:`, error instanceof Error ? error.message : error);
    }
  }

  private fallbackFailedRecently(videoId: string) {
    return (this.fallbackRetryAt.get(videoId) ?? 0) > Date.now();
  }

  private rememberFallbackFailure(videoId: string) {
    // Ids come from users, so the list must not grow without end.
    if (this.fallbackRetryAt.size >= 1000) this.fallbackRetryAt.clear();
    this.fallbackRetryAt.set(videoId, Date.now() + FALLBACK_RETRY_MS);
  }

  private async requestTranscript(videoId: string): Promise<TranscriptSegment[]> {
    let items: RawTranscriptItem[] | null = null;
    try {
      items = toMilliseconds(await fetchEnglishCaptions(videoId));
    } catch (error) {
      // Keep the real cause in the server log: the response only carries a short code the page can act on.
      console.error(`[youtube transcript] ${videoId}:`, error instanceof Error ? `${error.constructor.name}: ${error.message}` : error);
      const problem = describeTranscriptError(error);
      // When YouTube refuses this server (cloud addresses often get refused), ask a transcript service instead.
      // Skipped when the video simply has no captions, so credits are not spent for nothing.
      const apiKey = process.env.SUPADATA_API_KEY;
      if (apiKey && problem.code !== 'NO_CAPTIONS' && !this.fallbackFailedRecently(videoId)) {
        try {
          items = await fetchViaSupadata(videoId, apiKey);
        } catch (fallbackError) {
          console.error(`[youtube transcript] fallback failed for ${videoId}:`, fallbackError instanceof Error ? fallbackError.message : fallbackError);
        }
        if (!items || items.length === 0) this.rememberFallbackFailure(videoId);
      }
      if (!items || items.length === 0) throw new BadRequestException(problem);
    }
    return groupIntoSegments(cleanCaptions(items));
  }
}
