import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { parseFeed, type NewsArticle } from './news.feed.js';

/** A fixed address: nothing the caller sends decides what the server fetches. */
const FEED = 'https://globalvoices.org/feed/';
const FRESH_MS = 30 * 60_000;

@Injectable()
export class NewsService {
  private readonly logger = new Logger(NewsService.name);
  private kept: { at: number; articles: NewsArticle[] } | null = null;
  private loading: Promise<NewsArticle[]> | null = null;

  /** The latest articles. When the source cannot be reached, the last ones read are given instead. */
  async articles(now = Date.now()): Promise<NewsArticle[]> {
    if (this.kept && now - this.kept.at < FRESH_MS) return this.kept.articles;
    // readers arriving together share one request to the source
    this.loading ??= this.read(now).finally(() => (this.loading = null));
    return this.loading;
  }

  private async read(now: number): Promise<NewsArticle[]> {
    try {
      const response = await fetch(FEED, { signal: AbortSignal.timeout(20_000), headers: { 'User-Agent': 'news-reader' } });
      if (!response.ok) throw new Error(`the feed answered ${response.status}`);
      const articles = parseFeed(await response.text());
      if (!articles.length) throw new Error('no article in the feed');
      this.kept = { at: now, articles };
      return articles;
    } catch (error) {
      this.logger.warn(`news feed failed: ${error instanceof Error ? error.message : error}`);
      if (this.kept) return this.kept.articles;
      throw new ServiceUnavailableException('Chưa lấy được báo. Thử lại sau ít phút.');
    }
  }
}
