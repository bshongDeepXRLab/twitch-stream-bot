export class RateLimiter {
  private timestamps: Map<string, number[]> = new Map();

  constructor(
    private maxCount: number,
    private windowMs: number
  ) {}

  isAllowed(key: string): boolean {
    const now = Date.now();
    const times = this.timestamps.get(key) ?? [];

    // 윈도우 밖의 타임스탬프 제거
    const validTimes = times.filter(t => now - t < this.windowMs);

    if (validTimes.length >= this.maxCount) {
      this.timestamps.set(key, validTimes);
      return false;
    }

    validTimes.push(now);
    this.timestamps.set(key, validTimes);
    return true;
  }

  getCount(key: string): number {
    const now = Date.now();
    const times = this.timestamps.get(key) ?? [];
    return times.filter(t => now - t < this.windowMs).length;
  }

  reset(key: string): void {
    this.timestamps.delete(key);
  }

  resetAll(): void {
    this.timestamps.clear();
  }
}
