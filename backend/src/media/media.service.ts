import { Injectable, NotFoundException, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { geminiFetch } from '../common/gemini.js';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type FindOptionsSelect } from 'typeorm';
import { UserVideoLesson, YoutubeTranscriptCache } from './media.entity.js';
import {
  YoutubeTranscript,
  YoutubeTranscriptDisabledError,
  YoutubeTranscriptNotAvailableError,
  YoutubeTranscriptNotAvailableLanguageError,
  YoutubeTranscriptVideoUnavailableError,
} from 'youtube-transcript';
import { attachWords, cleanCaptions, fetchViaSupadata, groupIntoSegments, parseWordTimes, toMilliseconds, type RawTranscriptItem, type TranscriptSegment } from './youtube-transcript.util.js';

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
/** Saved lessons one learner may keep: each holds its captions, so the table cannot grow without end. */
export const MAX_LESSONS_PER_USER = 200;
const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const FALLBACK_RETRY_MS = 10 * 60 * 1000;
// Rows stored before the language was asked for may hold any language, and rows before word times were kept (en:) lack them.
const cacheKey = (videoId: string) => `en2:${videoId}`;

/** A learner is watching a spinner: give up on grading after this long. */
const GRADING_DEADLINE_MS = 30_000;

/**
 * Without a language the library takes the video's first caption track, which is often Arabic or Albanian.
 * It only matches codes exactly, so a video with just "en-GB" is asked again with the code it reports.
 */
async function fetchEnglishCaptions(videoId: string, fetchFn: typeof fetch) {
  try {
    return await YoutubeTranscript.fetchTranscript(videoId, { lang: 'en', fetch: fetchFn });
  } catch (error) {
    if (!(error instanceof YoutubeTranscriptNotAvailableLanguageError)) throw error;
    const variant = /Available languages: (.*)$/.exec(error.message)?.[1].split(', ').find((code) => code.startsWith('en-'));
    if (!variant) throw error;
    return YoutubeTranscript.fetchTranscript(videoId, { lang: variant, fetch: fetchFn });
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

  /**
   * The saved lessons without resending the captions the caller already has: every id that still exists, and the
   * lessons changed after `since` (the newest `updatedAt` the caller holds). Milliseconds only, as in a JavaScript Date.
   */
  async getUserVideosSince(userId: number, since: Date) {
    const rows = await this.mediaRepo.find({ where: { userId }, select: { id: true } satisfies FindOptionsSelect<UserVideoLesson> });
    const changed = await this.mediaRepo
      .createQueryBuilder('v')
      .where('v.userId = :userId', { userId })
      .andWhere("date_trunc('milliseconds', v.updatedAt) > :since", { since })
      .orderBy('v.updatedAt', 'DESC')
      .getMany();
    return { ids: rows.map((r) => r.id), changed };
  }

  async getVideo(userId: number, id: number) {
    const video = Number.isInteger(id) ? await this.mediaRepo.findOne({ where: { id, userId } }) : null;
    if (!video) throw new NotFoundException('Video lesson not found');
    return video;
  }

  async saveVideoLesson(userId: number, data: { youtubeVideoId: string; title: string; transcriptData: string; scoreCorrect?: number; scoreTotal?: number }, retried = false): Promise<UserVideoLesson> {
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
    if (!video && (await this.mediaRepo.count({ where: { userId } })) >= MAX_LESSONS_PER_USER) {
      throw new BadRequestException(`Bạn đã lưu tối đa ${MAX_LESSONS_PER_USER} bài. Hãy xóa bớt bài cũ rồi lưu tiếp.`);
    }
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
    try {
      return await this.mediaRepo.save(video);
    } catch (error) {
      // two saves of the same new video at once: the database refuses the second, which then updates the first
      if (!retried && (error as { code?: string })?.code === '23505') return this.saveVideoLesson(userId, data, true);
      throw error;
    }
  }

  async deleteVideoLesson(userId: number, id: number) {
    if (!Number.isInteger(id)) throw new NotFoundException('Video lesson not found');
    await this.mediaRepo.delete({ id, userId });
    return { success: true };
  }

  /**
   * `beforeExternalRequest` runs only when YouTube (or the paid service) has to be asked, not when stored captions
   * answer: it is where a caller applies its limit, and it may throw to refuse.
   */
  async fetchTranscript(videoId: string, beforeExternalRequest?: () => void) {
    // The body is not validated upstream, and TypeORM drops an undefined condition: the cache would answer
    // with some other video's captions.
    if (typeof videoId !== 'string' || !videoId.trim()) throw new BadRequestException('Thiếu mã video.');

    let pending = this.pendingTranscripts.get(videoId);
    if (!pending) {
      pending = this.loadTranscript(videoId, beforeExternalRequest).finally(() => this.pendingTranscripts.delete(videoId));
      this.pendingTranscripts.set(videoId, pending);
    }
    return { success: true, segments: await pending };
  }

  private async loadTranscript(videoId: string, beforeExternalRequest?: () => void): Promise<TranscriptSegment[]> {
    const cached = await this.readCache(videoId);
    if (cached && Date.now() - cached.updatedAt.getTime() < CACHE_MAX_AGE_MS) return cached.segmentsJson;

    // Nothing stored, or old enough that the uploader may have corrected the captions since.
    beforeExternalRequest?.();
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
    let captionFile = '';
    // the library only hands back whole lines; the file it read also holds the time of every word
    // The library calls a refused caption file "no captions" (YouTube answers 429 after many requests), so note it here.
    let refused = false;
    const readCaptionFile: typeof fetch = async (input, init) => {
      const res = await fetch(input, init);
      if (String(input).includes('timedtext')) {
        refused = res.status === 403 || res.status === 429 || res.status >= 500;
        captionFile = await res.clone().text().catch(() => '');
      }
      return res;
    };
    try {
      items = toMilliseconds(await fetchEnglishCaptions(videoId, readCaptionFile));
    } catch (error) {
      // Keep the real cause in the server log: the response only carries a short code the page can act on.
      console.error(`[youtube transcript] ${videoId}:`, error instanceof Error ? `${error.constructor.name}: ${error.message}` : error);
      const problem = describeTranscriptError(refused ? new Error('caption file refused') : error);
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
    const segments = groupIntoSegments(cleanCaptions(items));
    return captionFile ? attachWords(segments, parseWordTimes(captionFile)) : segments;
  }

  /** Evaluates how well a learner's summary (Vietnamese or English) captures a video or audio transcript. */
  async evaluateSummary(input: {
    transcript: string;
    summary: string;
    language?: 'vi' | 'en';
    title?: string;
  }): Promise<{
    score: number;
    verdict: string;
    coveredPoints: string[];
    missedPoints: string[];
    idealSummary: string;
  }> {
    // the body is not validated before this point: anything but text counts as empty
    const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
    const transcript = text(input.transcript).slice(0, 24000);
    const summary = text(input.summary).slice(0, 4000);
    const language = input.language === 'en' ? 'en' : 'vi';
    const title = text(input.title).slice(0, 160);

    if (!transcript) {
      throw new BadRequestException('Chưa có nội dung/phụ đề gốc của video hoặc audio để đối chiếu.');
    }
    if (summary.length < 5) {
      throw new BadRequestException('Hãy viết hoặc nói tóm tắt ngắn gọn nội dung bạn nghe được trước khi chấm điểm.');
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new ServiceUnavailableException('Máy chủ chưa cấu hình AI để chấm điểm tóm tắt.');
    }

    const langLabel = language === 'en' ? 'tiếng Anh (English)' : 'tiếng Việt';
    const prompt = `Bạn là giáo viên tiếng Anh chấm bài nghe-hiểu cho người học Việt Nam.
${title ? `Tiêu đề bài nghe: ${JSON.stringify(title)}\n` : ''}Nội dung gốc (transcript):
"""
${transcript}
"""

Bản tóm tắt của học viên (viết hoặc nói bằng ${langLabel}, có thể có lỗi chính tả nhẹ nếu nhập từ giọng nói):
"""
${summary}
"""

Hãy đánh giá học viên hiểu được bao nhiêu phần trăm nội dung chính của bài nghe (tập trung vào ý nghĩa và thông tin cốt lõi, không trừ điểm lỗi ngữ pháp hay lỗi nhận diện giọng nói nhỏ).
Trả về JSON đúng cấu trúc:
{
  "score": <số nguyên từ 0 đến 100 thể hiện % mức độ hiểu bài>,
  "verdict": "<1-2 câu nhận xét ngắn gọn, khích lệ bằng tiếng Việt>",
  "coveredPoints": ["<ý chính học viên đã nắm được (tiếng Việt)>", "..."],
  "missedPoints": ["<ý quan trọng còn thiếu hoặc hiểu nhầm (tiếng Việt)>", "..."],
  "idealSummary": "<tóm tắt chuẩn ngắn gọn 2-4 câu bằng ${langLabel}>"
}`;

    try {
      const response = await geminiFetch(
        apiKey,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
          }),
        },
        GRADING_DEADLINE_MS,
      );
      if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
      const data: any = await response.json();
      const raw = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text ?? 'null');
      // a missing score is a failed grading, not a mark of zero
      const rawScore = typeof raw?.score === 'number' || typeof raw?.score === 'string' ? Number.parseFloat(String(raw.score)) : NaN;
      if (!Number.isFinite(rawScore)) throw new Error(`Gemini sent no score (${data?.candidates?.[0]?.finishReason ?? 'no answer'})`);
      const score = Math.max(0, Math.min(100, Math.round(rawScore)));
      const cleanList = (arr: unknown) =>
        Array.isArray(arr)
          ? arr.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim()).slice(0, 6)
          : [];
      return {
        score,
        verdict: typeof raw?.verdict === 'string' && raw.verdict.trim() ? raw.verdict.trim() : 'Đã hoàn thành đánh giá bản tóm tắt.',
        coveredPoints: cleanList(raw?.coveredPoints),
        missedPoints: cleanList(raw?.missedPoints),
        idealSummary: typeof raw?.idealSummary === 'string' ? raw.idealSummary.trim() : '',
      };
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ServiceUnavailableException) throw error;
      // name and message only: the learner's text and the API key stay out of the log
      console.error('[evaluate summary]', error instanceof Error ? `${error.name}: ${error.message}` : error);
      throw new ServiceUnavailableException('AI đang bận, chưa chấm điểm tóm tắt được. Hãy thử lại sau ít phút.');
    }
  }
}
