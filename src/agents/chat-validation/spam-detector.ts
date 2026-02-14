import { TwitchChatMessage } from '../../types/chat';
import { ModerationConfig } from '../../types/config';
import { RateLimiter } from '../../utils/rate-limiter';
import { URL_PATTERN } from '../../config/rules';

export interface SpamResult {
  isSpam: boolean;
  severity: 'low' | 'medium' | 'high';
  reason: string;
}

export class SpamDetector {
  private rateLimiter: RateLimiter;
  private recentMessages: Map<string, string[]> = new Map();
  private config: ModerationConfig;

  constructor(config: ModerationConfig) {
    this.config = config;
    // 10초 윈도우 내 maxMessageRatePerUser 초과 시 스팸
    this.rateLimiter = new RateLimiter(config.maxMessageRatePerUser, 10_000);
  }

  check(message: TwitchChatMessage): SpamResult {
    // 모더레이터/VIP는 스팸 검사 면제
    if (message.isMod || message.isVIP) {
      return { isSpam: false, severity: 'low', reason: '' };
    }

    // 1. 메시지 빈도 검사
    if (!this.rateLimiter.isAllowed(message.userId)) {
      return {
        isSpam: true,
        severity: 'medium',
        reason: '메시지 빈도 초과',
      };
    }

    // 2. 반복 메시지 검사
    const recent = this.recentMessages.get(message.userId) ?? [];
    recent.push(message.text);
    if (recent.length > 10) recent.shift();
    this.recentMessages.set(message.userId, recent);

    const duplicateCount = recent.filter(m => m === message.text).length;
    if (duplicateCount >= 3) {
      return {
        isSpam: true,
        severity: 'medium',
        reason: '반복 메시지',
      };
    }

    // 3. 대문자 비율 검사 (영어 메시지)
    const letters = message.text.replace(/[^a-zA-Z]/g, '');
    if (letters.length > 5) {
      const upperRatio = letters.replace(/[^A-Z]/g, '').length / letters.length;
      if (upperRatio > this.config.capsLockThreshold) {
        return {
          isSpam: true,
          severity: 'low',
          reason: '과도한 대문자 사용',
        };
      }
    }

    // 4. 링크 검사
    if (this.config.enableLinkBlocking && URL_PATTERN.test(message.text)) {
      URL_PATTERN.lastIndex = 0;
      // 구독자는 링크 허용
      if (!message.isSubscriber) {
        return {
          isSpam: true,
          severity: 'low',
          reason: '링크 포함 (비구독자)',
        };
      }
    }

    // 5. 이모티콘 도배 (같은 문자 10번 이상 반복)
    if (/(.)\1{9,}/.test(message.text)) {
      return {
        isSpam: true,
        severity: 'low',
        reason: '문자 도배',
      };
    }

    return { isSpam: false, severity: 'low', reason: '' };
  }

  resetUser(userId: string): void {
    this.rateLimiter.reset(userId);
    this.recentMessages.delete(userId);
  }
}
