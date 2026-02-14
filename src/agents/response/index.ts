import { BaseAgent } from '../base-agent';
import { ChatSelector } from './chat-selector';
import { LLMClient } from './llm-client';
import { TTSService } from './tts-service';
import { ValidatedMessage, ChatSummary } from '../../types/chat';
import { AppConfig } from '../../types/config';
import { TwitchClient } from '../../services/twitch-client';

export class ResponseAgent extends BaseAgent {
  readonly name = 'Response';

  private chatSelector!: ChatSelector;
  private llmClient!: LLMClient;
  private ttsService!: TTSService;
  private twitchClient: TwitchClient;
  private latestSummary?: ChatSummary;
  private responseQueue: ValidatedMessage[] = [];
  private isProcessing = false;
  private cleanupInterval?: ReturnType<typeof setInterval>;

  constructor(config: AppConfig, twitchClient: TwitchClient) {
    super(config);
    this.twitchClient = twitchClient;
  }

  protected async onStart(): Promise<void> {
    this.chatSelector = new ChatSelector(this.config);
    this.llmClient = new LLMClient(this.config.openai, this.config.persona);
    this.ttsService = new TTSService(this.config.tts);

    // 검증 통과한 메시지 중 응답 대상 선별
    this.eventBus.on('validation:passed', async (message) => {
      if (message.isGameCommand) return;

      const result = this.chatSelector.evaluate(message);
      if (result.selected) {
        this.logger.info(
          `응답 대상 선택: ${message.username} - ${result.reason}`
        );
        this.eventBus.emit('response:chat-selected', {
          message,
          reason: result.reason,
        });
        this.responseQueue.push(message);
        this.processQueue();
      }
    });

    // 채팅 요약 수신
    this.eventBus.on('chat:summary', (summary) => {
      this.latestSummary = summary;
      this.llmClient.updateContext(summary);
    });

    // 봇 응답 검증 결과 수신
    this.eventBus.on('validation:bot-response-checked', async (result) => {
      const responseText = result.isClean
        ? result.originalResponse
        : result.sanitizedResponse;

      if (responseText && result.targetMessage) {
        await this.sendResponse(responseText, result.targetMessage.channel);
      }
    });

    // 1시간마다 TTS 파일 정리
    this.cleanupInterval = setInterval(() => {
      this.ttsService.cleanup();
    }, 3600_000);
  }

  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.responseQueue.length === 0) return;
    this.isProcessing = true;

    try {
      const message = this.responseQueue.shift()!;
      this._messagesProcessed++;

      // LLM 응답 생성
      const responseText = await this.llmClient.generateResponse(
        message,
        this.latestSummary
      );

      this.logger.info(`LLM 응답 생성: "${responseText.slice(0, 50)}..."`);

      // 검증 요청
      this.eventBus.emit('response:generated', {
        text: responseText,
        targetMessage: message,
      });
    } catch (error) {
      this.emitError(error as Error, 'processQueue');
    } finally {
      this.isProcessing = false;

      // 큐에 남은 메시지 처리 (2초 간격)
      if (this.responseQueue.length > 0) {
        setTimeout(() => this.processQueue(), 2000);
      }
    }
  }

  private async sendResponse(text: string, channel: string): Promise<void> {
    // 1. Twitch 채팅에 전송
    try {
      await this.twitchClient.say(channel, text);
      this.logger.info(`채팅 응답 전송: ${channel}`);
    } catch (error) {
      this.emitError(error as Error, 'chat-send');
    }

    // 2. TTS 생성
    try {
      const audioPath = await this.ttsService.synthesize(text);
      this.eventBus.emit('response:tts-ready', { text, audioPath });
      this.logger.info(`TTS 생성 완료: ${audioPath}`);
    } catch (error) {
      this.emitError(error as Error, 'tts-synthesis');
    }

    this.eventBus.emit('response:sent', { text, channel });
  }

  protected async onStop(): Promise<void> {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.responseQueue = [];
    await this.ttsService.cleanup();
  }
}
