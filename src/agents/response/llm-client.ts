import OpenAI from 'openai';
import { OpenAIConfig, PersonaConfig } from '../../types/config';
import { ValidatedMessage, ChatSummary } from '../../types/chat';
import { buildSystemPrompt } from '../../config/persona';
import { createLogger } from '../../utils/logger';

const logger = createLogger('LLMClient');

export class LLMClient {
  private client: OpenAI;
  private config: OpenAIConfig;
  private persona: PersonaConfig;
  private summaryText?: string;
  private conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  private maxHistorySize = 20;

  constructor(config: OpenAIConfig, persona: PersonaConfig) {
    this.config = config;
    this.persona = persona;
    this.client = new OpenAI({ apiKey: config.apiKey });
  }

  updateContext(summary: ChatSummary): void {
    const parts = [
      `최근 ${summary.totalMessages}개 메시지, ${summary.uniqueUsers}명 참여`,
      `분위기: ${summary.sentiment === 'positive' ? '긍정적' : summary.sentiment === 'negative' ? '부정적' : '중립'}`,
    ];

    if (summary.topTopics.length > 0) {
      parts.push(`주요 화제: ${summary.topTopics.join(', ')}`);
    }

    if (summary.topUsers.length > 0) {
      parts.push(`활발한 유저: ${summary.topUsers.map(u => u.username).join(', ')}`);
    }

    this.summaryText = parts.join('\n');
  }

  async generateResponse(message: ValidatedMessage, summary?: ChatSummary): Promise<string> {
    if (summary) {
      this.updateContext(summary);
    }

    const systemPrompt = buildSystemPrompt(this.persona, this.summaryText);

    // 대화 기록에 사용자 메시지 추가
    this.conversationHistory.push({
      role: 'user',
      content: `[${message.displayName}] ${message.text}`,
    });

    // 기록 크기 제한
    if (this.conversationHistory.length > this.maxHistorySize) {
      this.conversationHistory = this.conversationHistory.slice(-this.maxHistorySize);
    }

    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...this.conversationHistory,
        ],
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
      });

      const content = response.choices[0]?.message?.content ?? '';

      // 응답을 대화 기록에 추가
      this.conversationHistory.push({
        role: 'assistant',
        content,
      });

      // 200자 제한 (Twitch 채팅 한계 고려)
      const trimmed = content.slice(0, 200);
      return trimmed;
    } catch (error) {
      logger.error('LLM 응답 생성 실패', { error });

      // 폴백 응답
      const fallbacks = [
        '잠시 생각 중이에요...',
        '음, 좋은 질문이네요!',
        '재미있는 이야기네요!',
      ];
      return fallbacks[Math.floor(Math.random() * fallbacks.length)];
    }
  }
}
