import * as tmi from 'tmi.js';
import { v4 as uuidv4 } from 'uuid';
import { TwitchConfig } from '../types/config';
import { TwitchChatMessage } from '../types/chat';
import { EventBus } from './event-bus';
import { createLogger } from '../utils/logger';

const logger = createLogger('TwitchClient');

export class TwitchClient {
  private client: tmi.Client;
  private eventBus: EventBus;
  private lastSendTime = 0;
  private rateLimitMs: number;

  constructor(config: TwitchConfig, eventBus: EventBus) {
    this.eventBus = eventBus;
    this.rateLimitMs = config.rateLimitMs;

    this.client = new tmi.Client({
      options: { debug: false },
      connection: {
        secure: true,
        reconnect: true,
      },
      identity: {
        username: config.username,
        password: config.oauthToken,
      },
      channels: config.channels,
    });

    this.setupHandlers();
  }

  private setupHandlers(): void {
    this.client.on('message', (channel, tags, message, self) => {
      const chatMessage: TwitchChatMessage = {
        id: tags.id ?? uuidv4(),
        channel,
        username: tags.username ?? 'unknown',
        displayName: tags['display-name'] ?? tags.username ?? 'unknown',
        userId: tags['user-id'] ?? 'unknown',
        text: message,
        timestamp: new Date(),
        tags: tags as unknown as Record<string, unknown>,
        isMod: tags.mod ?? false,
        isSubscriber: tags.subscriber ?? false,
        isVIP: (tags.badges as Record<string, string>)?.vip !== undefined,
        isSelf: self,
        badges: (tags.badges as Record<string, string>) ?? {},
      };

      this.eventBus.emit('twitch:raw-message', chatMessage);
    });

    this.client.on('connected', (addr, port) => {
      logger.info(`Twitch IRC 연결됨: ${addr}:${port}`);
      const channels = this.client.getChannels();
      this.eventBus.emit('twitch:connected', { channels });
    });

    this.client.on('disconnected', (reason) => {
      logger.warn(`Twitch IRC 연결 끊김: ${reason}`);
      this.eventBus.emit('twitch:disconnected', { reason: reason ?? 'unknown' });
    });
  }

  async connect(): Promise<void> {
    await this.client.connect();
  }

  async disconnect(): Promise<void> {
    await this.client.disconnect();
  }

  async say(channel: string, message: string): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastSendTime;
    if (elapsed < this.rateLimitMs) {
      await new Promise(resolve => setTimeout(resolve, this.rateLimitMs - elapsed));
    }

    await this.client.say(channel, message);
    this.lastSendTime = Date.now();
  }

  async timeout(channel: string, username: string, durationSeconds: number, reason?: string): Promise<void> {
    await this.client.timeout(channel, username, durationSeconds, reason);
  }

  async ban(channel: string, username: string, reason?: string): Promise<void> {
    await this.client.ban(channel, username, reason);
  }

  async deletemessage(channel: string, messageId: string): Promise<void> {
    await this.client.deletemessage(channel, messageId);
  }

  getChannels(): string[] {
    return this.client.getChannels();
  }
}
