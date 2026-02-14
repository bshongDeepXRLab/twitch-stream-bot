import { EventBus } from './services/event-bus';
import { TwitchClient } from './services/twitch-client';
import { IAgent } from './types/agent';
import { AppConfig } from './types/config';
import { ChatCollectorAgent } from './agents/chat-collector';
import { ChatValidationAgent } from './agents/chat-validation';
import { GameInteractionAgent } from './agents/game-interaction';
import { ResponseAgent } from './agents/response';
import { createLogger } from './utils/logger';
import * as winston from 'winston';

export class Orchestrator {
  private eventBus: EventBus;
  private agents: IAgent[] = [];
  private twitchClient: TwitchClient;
  private logger: winston.Logger;
  private healthCheckInterval?: ReturnType<typeof setInterval>;

  constructor(private config: AppConfig) {
    this.logger = createLogger('Orchestrator');
    this.eventBus = new EventBus();
    this.twitchClient = new TwitchClient(config.twitch, this.eventBus);
  }

  getTwitchClient(): TwitchClient {
    return this.twitchClient;
  }

  getEventBus(): EventBus {
    return this.eventBus;
  }

  async bootstrap(): Promise<void> {
    this.logger.info('오케스트레이터 부트스트랩 시작');

    // 에이전트 생성
    this.agents = [
      new ChatValidationAgent(this.config),
      new ChatCollectorAgent(this.config),
      new GameInteractionAgent(this.config),
      new ResponseAgent(this.config, this.twitchClient),
    ];

    // 시스템 이벤트 핸들러 등록
    this.registerSystemHandlers();

    // 모든 에이전트 시작
    for (const agent of this.agents) {
      try {
        await agent.start(this.eventBus);
        this.logger.info(`에이전트 시작됨: ${agent.name}`);
      } catch (error) {
        this.logger.error(`에이전트 시작 실패: ${agent.name}`, { error });
        throw error;
      }
    }

    // Twitch IRC 연결
    await this.twitchClient.connect();
    this.logger.info('Twitch IRC 연결 완료');

    // 인사 메시지 전송
    for (const channel of this.config.twitch.channels) {
      await this.twitchClient.say(channel, this.config.persona.greetingMessage);
    }

    // 헬스체크 (30초마다)
    this.healthCheckInterval = setInterval(() => {
      this.runHealthCheck();
    }, 30_000);

    this.logger.info('=== 봇 가동 완료 ===');
  }

  async shutdown(reason: string): Promise<void> {
    this.logger.info(`시스템 종료 시작: ${reason}`);
    this.eventBus.emit('system:shutdown', { reason });

    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    // 역순으로 에이전트 종료
    for (const agent of [...this.agents].reverse()) {
      try {
        await agent.stop();
        this.logger.info(`에이전트 종료됨: ${agent.name}`);
      } catch (error) {
        this.logger.error(`에이전트 종료 실패: ${agent.name}`, { error });
      }
    }

    await this.twitchClient.disconnect();
    this.eventBus.removeAllListeners();
    this.logger.info('시스템 종료 완료');
  }

  private registerSystemHandlers(): void {
    this.eventBus.on('system:error', ({ agent, error, context }) => {
      this.logger.error(`[${agent}] ${error.message}`, { context });
    });

    // Twitch 채팅에 응답 전송
    this.eventBus.on('response:sent', async ({ text, channel }) => {
      try {
        await this.twitchClient.say(channel, text);
      } catch (error) {
        this.logger.error('채팅 응답 전송 실패', { error });
      }
    });

    // 모더레이션 액션 실행
    this.eventBus.on('validation:failed', async ({ message, action }) => {
      try {
        switch (action.type) {
          case 'timeout':
            await this.twitchClient.timeout(
              message.channel,
              message.username,
              action.durationSeconds,
              '규칙 위반'
            );
            break;
          case 'ban':
            await this.twitchClient.ban(
              message.channel,
              message.username,
              action.reason
            );
            break;
          case 'delete':
            await this.twitchClient.deletemessage(message.channel, message.id);
            break;
        }
      } catch (error) {
        this.logger.error('모더레이션 액션 실패', { error });
      }
    });

    // Graceful shutdown
    const handleShutdown = (signal: string) => {
      this.shutdown(signal).then(() => process.exit(0));
    };
    process.on('SIGINT', () => handleShutdown('SIGINT'));
    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  }

  private runHealthCheck(): void {
    for (const agent of this.agents) {
      const status = agent.getStatus();
      if (!status.running) {
        this.logger.warn(`에이전트 중지됨: ${status.name}`);
      }
      this.eventBus.emit('system:agent-status', status);
    }
  }
}
