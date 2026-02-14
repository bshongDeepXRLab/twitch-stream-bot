import { ValidatedMessage } from '../../types/chat';
import { AppConfig } from '../../types/config';

export interface SelectionResult {
  selected: boolean;
  reason: string;
}

export class ChatSelector {
  private lastResponseTime = 0;
  private minResponseInterval = 10_000; // 최소 10초 간격
  private recentTopics: string[] = [];
  private botName: string;

  constructor(config: AppConfig) {
    this.botName = config.persona.name.toLowerCase();
  }

  evaluate(message: ValidatedMessage): SelectionResult {
    const now = Date.now();

    // 최소 응답 간격 체크
    if (now - this.lastResponseTime < this.minResponseInterval) {
      return { selected: false, reason: 'cooldown' };
    }

    const text = message.text.toLowerCase();

    // 1. 봇 멘션 (@봇이름)
    if (text.includes(`@${this.botName}`) || text.includes(this.botName)) {
      this.lastResponseTime = now;
      return { selected: true, reason: 'bot_mention' };
    }

    // 2. 질문 형태 감지
    if (this.isQuestion(message.text)) {
      this.lastResponseTime = now;
      return { selected: true, reason: 'question' };
    }

    // 3. 인사말 감지
    if (this.isGreeting(message.text)) {
      // 인사에는 20% 확률로만 응답 (너무 자주 인사 안 하도록)
      if (Math.random() < 0.2) {
        this.lastResponseTime = now;
        return { selected: true, reason: 'greeting' };
      }
    }

    // 4. 감정 표현이 강한 메시지 (10% 확률)
    if (message.sentiment === 'positive' && Math.random() < 0.1) {
      this.lastResponseTime = now;
      return { selected: true, reason: 'positive_reaction' };
    }

    return { selected: false, reason: 'not_selected' };
  }

  private isQuestion(text: string): boolean {
    const questionPatterns = [
      /\?$/, /\?\s*$/,
      /뭐야/, /뭔가/, /어떻게/, /왜\s/, /어디/, /누가/, /언제/,
      /몰라/, /알려줘/, /알려주/, /가르쳐/,
      /what/i, /how/i, /why/i, /when/i, /where/i, /who/i,
    ];
    return questionPatterns.some(p => p.test(text));
  }

  private isGreeting(text: string): boolean {
    const greetings = [
      '안녕', '하이', '헬로', '반가', 'hi', 'hello', 'hey',
      '왔다', '접속', '입장',
    ];
    const lower = text.toLowerCase();
    return greetings.some(g => lower.includes(g));
  }
}
