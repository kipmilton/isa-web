import { safeStorage } from './safeStorage';

interface RateLimitEntry {
  attempts: number;
  firstAttemptTime: number;
  blockedUntil: number | null;
}

const RATE_LIMIT_PREFIX = 'rate_limit_';

/**
 * Rate limiter for login attempts and other sensitive operations
 * Blocks user for 1 hour after 4 consecutive failed attempts within 1 minute
 */
export class RateLimiter {
  private key: string;
  private maxAttempts: number;
  private windowMs: number;
  private blockDurationMs: number;

  constructor(
    key: string,
    maxAttempts: number = 4,
    windowMs: number = 60000, // 1 minute
    blockDurationMs: number = 3600000 // 1 hour
  ) {
    this.key = RATE_LIMIT_PREFIX + key;
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.blockDurationMs = blockDurationMs;
  }

  private getEntry(): RateLimitEntry {
    try {
      const stored = safeStorage.getItem(this.key);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Error reading rate limit entry:', e);
    }
    return { attempts: 0, firstAttemptTime: 0, blockedUntil: null };
  }

  private setEntry(entry: RateLimitEntry): void {
    try {
      safeStorage.setItem(this.key, JSON.stringify(entry));
    } catch (e) {
      console.warn('Error saving rate limit entry:', e);
    }
  }

  /**
   * Check if the user is currently blocked
   */
  isBlocked(): { blocked: boolean; remainingMs: number } {
    const entry = this.getEntry();
    const now = Date.now();

    if (entry.blockedUntil && entry.blockedUntil > now) {
      return { blocked: true, remainingMs: entry.blockedUntil - now };
    }

    // Clear block if expired
    if (entry.blockedUntil && entry.blockedUntil <= now) {
      this.reset();
    }

    return { blocked: false, remainingMs: 0 };
  }

  /**
   * Record a failed attempt
   * Returns true if user is now blocked
   */
  recordFailedAttempt(): boolean {
    const entry = this.getEntry();
    const now = Date.now();

    // Check if already blocked
    if (entry.blockedUntil && entry.blockedUntil > now) {
      return true;
    }

    // Reset if window has passed
    if (entry.firstAttemptTime && now - entry.firstAttemptTime > this.windowMs) {
      entry.attempts = 1;
      entry.firstAttemptTime = now;
      entry.blockedUntil = null;
    } else {
      // Increment attempts
      entry.attempts += 1;
      if (!entry.firstAttemptTime) {
        entry.firstAttemptTime = now;
      }
    }

    // Check if should block
    if (entry.attempts >= this.maxAttempts) {
      entry.blockedUntil = now + this.blockDurationMs;
      this.setEntry(entry);
      return true;
    }

    this.setEntry(entry);
    return false;
  }

  /**
   * Record a successful attempt (clears rate limit)
   */
  recordSuccess(): void {
    this.reset();
  }

  /**
   * Reset the rate limiter
   */
  reset(): void {
    safeStorage.removeItem(this.key);
  }

  /**
   * Get remaining attempts before block
   */
  getRemainingAttempts(): number {
    const entry = this.getEntry();
    const now = Date.now();

    // Check if window has passed
    if (entry.firstAttemptTime && now - entry.firstAttemptTime > this.windowMs) {
      return this.maxAttempts;
    }

    return Math.max(0, this.maxAttempts - entry.attempts);
  }

  /**
   * Get formatted remaining block time
   */
  getFormattedBlockTime(): string {
    const { blocked, remainingMs } = this.isBlocked();
    if (!blocked) return '';

    const minutes = Math.ceil(remainingMs / 60000);
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hours}h ${mins}m`;
    }
    return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
  }
}

// Pre-configured rate limiters for common use cases
export const loginRateLimiter = new RateLimiter('login', 4, 60000, 3600000);
export const ticketRateLimiter = new RateLimiter('ticket', 5, 300000, 1800000); // 5 attempts per 5 min, 30 min block
export const vendorOnboardingRateLimiter = new RateLimiter('vendor_onboarding', 3, 600000, 3600000); // 3 per 10 min, 1 hour block
