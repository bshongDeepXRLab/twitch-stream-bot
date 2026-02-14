import { IAgent, AgentStatus } from '../types/agent';
import { AppConfig } from '../types/config';
import { EventBus } from '../services/event-bus';
import { createLogger } from '../utils/logger';
import * as winston from 'winston';

export abstract class BaseAgent implements IAgent {
  abstract readonly name: string;
  protected eventBus!: EventBus;
  protected config: AppConfig;
  protected logger!: winston.Logger;
  protected _running = false;
  protected _startedAt?: Date;
  protected _messagesProcessed = 0;
  protected _lastError?: string;
  protected _lastErrorAt?: Date;

  constructor(config: AppConfig) {
    this.config = config;
  }

  async start(eventBus: EventBus): Promise<void> {
    this.eventBus = eventBus;
    this.logger = createLogger(this.name);
    this._running = true;
    this._startedAt = new Date();
    this.logger.info(`${this.name} 에이전트 시작`);
    await this.onStart();
  }

  async stop(): Promise<void> {
    this._running = false;
    this.logger.info(`${this.name} 에이전트 종료`);
    await this.onStop();
  }

  getStatus(): AgentStatus {
    return {
      name: this.name,
      running: this._running,
      uptime: this._startedAt ? Date.now() - this._startedAt.getTime() : 0,
      messagesProcessed: this._messagesProcessed,
      lastError: this._lastError,
      lastErrorAt: this._lastErrorAt,
    };
  }

  protected emitError(error: Error, context?: string): void {
    this._lastError = error.message;
    this._lastErrorAt = new Date();
    this.logger.error(`오류 발생: ${error.message}`, { context });
    this.eventBus.emit('system:error', {
      agent: this.name,
      error,
      context,
    });
  }

  protected abstract onStart(): Promise<void>;
  protected abstract onStop(): Promise<void>;
}
