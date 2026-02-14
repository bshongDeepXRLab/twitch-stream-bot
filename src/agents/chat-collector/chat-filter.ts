import { TwitchChatMessage, FilterResult } from '../../types/chat';
import { AppConfig } from '../../types/config';
import { KNOWN_BOT_NAMES } from '../../config/rules';

export class ChatFilter {
  private botNames: Set<string>;
  private botUsername: string;

  constructor(config: AppConfig) {
    this.botUsername = config.twitch.username.toLowerCase();
    this.botNames = new Set(KNOWN_BOT_NAMES.map(n => n.toLowerCase()));
  }

  check(message: TwitchChatMessage): FilterResult {
    // 봇 자신의 메시지
    if (message.isSelf) {
      return { isValid: false, reason: 'self_message' };
    }

    // 알려진 봇 메시지
    if (this.botNames.has(message.username.toLowerCase())) {
      return { isValid: false, reason: 'known_bot' };
    }

    // 빈 메시지
    const trimmed = message.text.trim();
    if (trimmed.length === 0) {
      return { isValid: false, reason: 'empty_message' };
    }

    // 너무 짧은 메시지 (1자)
    if (trimmed.length < 2) {
      return { isValid: false, reason: 'too_short' };
    }

    // Twitch 시스템/액션 메시지 무시
    if (message.tags['message-type'] === 'action') {
      return { isValid: false, reason: 'action_message' };
    }

    return { isValid: true };
  }
}
