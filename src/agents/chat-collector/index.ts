import { BaseAgent } from '../base-agent';
import { ChatFilter } from './chat-filter';
import { ChatLogger } from './chat-logger';
import { ChatSummarizer } from './chat-summarizer';
import { TwitchChatMessage } from '../../types/chat';

export class ChatCollectorAgent extends BaseAgent {
  readonly name = 'ChatCollector';

  private chatFilter!: ChatFilter;
  private chatLogger!: ChatLogger;
  private chatSummarizer!: ChatSummarizer;
  private summaryInterval?: ReturnType<typeof setInterval>;

  protected async onStart(): Promise<void> {
    this.chatFilter = new ChatFilter(this.config);
    this.chatLogger = new ChatLogger(this.config.logging);
    this.chatSummarizer = new ChatSummarizer();

    // raw 메시지 수신 → 필터링 → 로깅 → 발행
    this.eventBus.on('twitch:raw-message', async (message) => {
      await this.handleMessage(message);
    });

    // 5분마다 채팅 요약 생성
    this.summaryInterval = setInterval(() => {
      const summary = this.chatSummarizer.generateSummary();
      if (summary) {
        this.logger.info(
          `채팅 요약 생성: ${summary.totalMessages}건, ${summary.uniqueUsers}명`
        );
        this.eventBus.emit('chat:summary', summary);
      }
    }, 5 * 60 * 1000);
  }

  private async handleMessage(message: TwitchChatMessage): Promise<void> {
    this._messagesProcessed++;

    // 1차 필터링
    const filterResult = this.chatFilter.check(message);
    if (!filterResult.isValid) {
      this.eventBus.emit('chat:filtered-out', {
        message,
        reason: filterResult.reason!,
      });
      await this.chatLogger.log(message, true, filterResult.reason);
      return;
    }

    // 유효 메시지 로깅
    try {
      const logResult = await this.chatLogger.log(message, false);
      this.eventBus.emit('chat:logged', logResult);
    } catch (error) {
      this.emitError(error as Error, 'chat-logging');
    }

    // 요약 버퍼에 추가
    this.chatSummarizer.addMessage(message);

    // 유효 메시지 이벤트 발행
    this.eventBus.emit('chat:valid-message', message);
  }

  protected async onStop(): Promise<void> {
    if (this.summaryInterval) {
      clearInterval(this.summaryInterval);
    }
    this.chatLogger.destroy();
  }
}
