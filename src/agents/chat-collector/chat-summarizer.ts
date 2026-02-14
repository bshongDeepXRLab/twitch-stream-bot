import { TwitchChatMessage, ChatSummary } from '../../types/chat';

export class ChatSummarizer {
  private messageBuffer: TwitchChatMessage[] = [];
  private lastSummaryAt: Date = new Date();

  addMessage(message: TwitchChatMessage): void {
    this.messageBuffer.push(message);
  }

  generateSummary(): ChatSummary | null {
    if (this.messageBuffer.length === 0) return null;

    const now = new Date();
    const messages = [...this.messageBuffer];
    this.messageBuffer = [];

    // 유저별 메시지 카운트
    const userCounts = new Map<string, number>();
    for (const msg of messages) {
      userCounts.set(msg.username, (userCounts.get(msg.username) ?? 0) + 1);
    }

    // 상위 유저
    const topUsers = Array.from(userCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([username, messageCount]) => ({ username, messageCount }));

    // 고유 유저 수
    const uniqueUsers = userCounts.size;

    // 간단한 주제 추출 (자주 등장하는 단어 기반)
    const topTopics = this.extractTopics(messages);

    // 간단한 감정 분석
    const sentiment = this.analyzeSentiment(messages);

    const summary: ChatSummary = {
      period: {
        start: this.lastSummaryAt,
        end: now,
      },
      totalMessages: messages.length,
      uniqueUsers,
      topTopics,
      topUsers,
      sentiment,
    };

    this.lastSummaryAt = now;
    return summary;
  }

  private extractTopics(messages: TwitchChatMessage[]): string[] {
    const wordCounts = new Map<string, number>();
    const stopWords = new Set([
      '이', '그', '저', '것', '수', '등', '들', '좀', '잘',
      '더', '많', '않', '없', '있', '하', '되', '보', '나',
      '우리', '너', '제', '내', '거', '데', '때',
      'the', 'a', 'an', 'is', 'are', 'was', 'i', 'you', 'it',
      'lol', 'lmao', 'ㅋㅋ', 'ㅎㅎ', 'ㅋㅋㅋ', 'ㅎㅎㅎ',
    ]);

    for (const msg of messages) {
      const words = msg.text.split(/\s+/)
        .filter(w => w.length > 1 && !w.startsWith('!'));

      for (const word of words) {
        const lower = word.toLowerCase();
        if (!stopWords.has(lower)) {
          wordCounts.set(lower, (wordCounts.get(lower) ?? 0) + 1);
        }
      }
    }

    return Array.from(wordCounts.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word]) => word);
  }

  private analyzeSentiment(
    messages: TwitchChatMessage[]
  ): 'positive' | 'neutral' | 'negative' {
    const positivePatterns = [
      /ㅋㅋ+/, /ㅎㅎ+/, /좋/, /재미/, /최고/, /감사/, /대박/, /멋/,
      /lol/i, /haha/i, /nice/i, /good/i, /great/i, /awesome/i,
      /❤️/, /😊/, /😂/, /👍/,
    ];
    const negativePatterns = [
      /싫/, /별로/, /나쁘/, /최악/, /짜증/, /화나/,
      /bad/i, /terrible/i, /awful/i, /hate/i,
      /😡/, /😢/, /👎/,
    ];

    let positiveCount = 0;
    let negativeCount = 0;

    for (const msg of messages) {
      for (const pattern of positivePatterns) {
        if (pattern.test(msg.text)) { positiveCount++; break; }
      }
      for (const pattern of negativePatterns) {
        if (pattern.test(msg.text)) { negativeCount++; break; }
      }
    }

    const total = messages.length;
    if (positiveCount > total * 0.3) return 'positive';
    if (negativeCount > total * 0.3) return 'negative';
    return 'neutral';
  }
}
