import { BaseAgent } from '../base-agent';
import { ProfanityFilter } from './profanity-filter';
import { SpamDetector } from './spam-detector';
import { ModerationActions } from './moderation-actions';
import { TwitchChatMessage, ValidatedMessage } from '../../types/chat';
import { RuleViolation } from '../../types/events';

export class ChatValidationAgent extends BaseAgent {
  readonly name = 'ChatValidation';

  private profanityFilter!: ProfanityFilter;
  private spamDetector!: SpamDetector;
  private moderationActions!: ModerationActions;

  protected async onStart(): Promise<void> {
    this.profanityFilter = new ProfanityFilter(this.config.moderation);
    this.spamDetector = new SpamDetector(this.config.moderation);
    this.moderationActions = new ModerationActions(this.config.moderation);

    // 시청자 채팅 검증
    this.eventBus.on('chat:valid-message', async (message) => {
      await this.validateViewerMessage(message);
    });

    // 봇 자체 응답 검증
    this.eventBus.on('response:generated', async ({ text, targetMessage }) => {
      this.validateBotResponse(text, targetMessage);
    });
  }

  private async validateViewerMessage(message: TwitchChatMessage): Promise<void> {
    this._messagesProcessed++;
    const violations: RuleViolation[] = [];

    // 비속어 검사
    if (this.config.moderation.enableProfanityFilter) {
      const profanityResult = this.profanityFilter.check(message.text);
      if (profanityResult.hasProfanity) {
        violations.push({
          rule: 'profanity',
          severity: profanityResult.severity,
          details: profanityResult.matched.join(', '),
        });
      }
    }

    // 스팸 검사
    if (this.config.moderation.enableSpamDetection) {
      const spamResult = this.spamDetector.check(message);
      if (spamResult.isSpam) {
        violations.push({
          rule: 'spam',
          severity: spamResult.severity,
          details: spamResult.reason,
        });
      }
    }

    if (violations.length > 0) {
      const action = this.moderationActions.determineAction(violations);
      this.logger.warn(
        `규칙 위반 감지: ${message.username} - ${violations.map(v => v.rule).join(', ')}`
      );
      this.eventBus.emit('validation:failed', {
        message,
        violations,
        action,
      });
      return;
    }

    // 검증 통과
    const validated: ValidatedMessage = {
      ...message,
      validatedAt: new Date(),
      validationScore: 1.0,
      isGameCommand: this.isGameCommand(message.text),
      sentiment: this.detectSentiment(message.text),
    };

    this.eventBus.emit('validation:passed', validated);
  }

  private validateBotResponse(text: string, targetMessage?: ValidatedMessage): void {
    const profanityResult = this.profanityFilter.check(text);

    this.eventBus.emit('validation:bot-response-checked', {
      originalResponse: text,
      isClean: !profanityResult.hasProfanity,
      sanitizedResponse: profanityResult.hasProfanity
        ? this.profanityFilter.sanitize(text)
        : undefined,
      targetMessage,
    });
  }

  private isGameCommand(text: string): boolean {
    return text.startsWith(this.config.game.commandPrefix);
  }

  private detectSentiment(text: string): 'positive' | 'neutral' | 'negative' {
    const positivePatterns = [/ㅋㅋ+/, /ㅎㅎ+/, /좋/, /재미/, /최고/, /감사/, /대박/];
    const negativePatterns = [/싫/, /별로/, /최악/, /짜증/, /화나/];

    for (const p of positivePatterns) {
      if (p.test(text)) return 'positive';
    }
    for (const p of negativePatterns) {
      if (p.test(text)) return 'negative';
    }
    return 'neutral';
  }

  protected async onStop(): Promise<void> {
    // 정리 필요 없음
  }
}
