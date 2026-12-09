import { HttpException } from '@nestjs/common';

/** In-memory limit of calls per account in a sliding window, for endpoints that spend a shared paid quota. */
export class RateLimit {
  private readonly calls = new Map<number, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly message = 'Bạn dùng gợi ý AI hơi nhiều. Thử lại sau vài phút nhé.',
  ) {}

  take(userId: number): void {
    const now = Date.now();
    const recent = (this.calls.get(userId) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) throw new HttpException(this.message, 429);
    recent.push(now);
    this.calls.set(userId, recent);
  }

  /** Gives back the latest call, for one that failed and so delivered nothing. */
  refund(userId: number): void {
    this.calls.get(userId)?.pop();
  }
}
