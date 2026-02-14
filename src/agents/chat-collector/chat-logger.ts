import * as fs from 'fs';
import * as path from 'path';
import { TwitchChatMessage, ChatLogEntry } from '../../types/chat';
import { LoggingConfig } from '../../types/config';
import { createLogger } from '../../utils/logger';

const logger = createLogger('ChatLogger');

export class ChatLogger {
  private logDir: string;
  private jsonlBuffer: ChatLogEntry[] = [];
  private flushInterval: ReturnType<typeof setInterval>;

  constructor(config: LoggingConfig) {
    this.logDir = config.chatLogDir;
    this.ensureDir(this.logDir);

    // 10초마다 버퍼를 디스크에 플러시
    this.flushInterval = setInterval(() => {
      this.flush();
    }, 10_000);
  }

  async log(
    message: TwitchChatMessage,
    isFiltered: boolean,
    filterReason?: string
  ): Promise<{ messageId: string; filePath: string }> {
    const dateStr = this.getDateStr();
    const dirPath = path.join(this.logDir, dateStr);
    this.ensureDir(dirPath);

    const channelName = message.channel.replace('#', '');
    const filePath = path.join(dirPath, `${channelName}.log`);

    // NinjaChatLog 스타일 텍스트 로그
    const timeStr = this.getTimeStr(message.timestamp);
    const badgeStr = this.formatBadges(message);
    const filterMark = isFiltered ? '[FILTERED] ' : '';
    const logLine = `[${timeStr}] ${badgeStr}${filterMark}${message.displayName}: ${message.text}\n`;

    fs.appendFileSync(filePath, logLine, 'utf-8');

    // JSON Lines 형식 구조화 로그
    const entry: ChatLogEntry = {
      timestamp: message.timestamp.toISOString(),
      channel: message.channel,
      username: message.username,
      displayName: message.displayName,
      userId: message.userId,
      message: message.text,
      badges: Object.keys(message.badges),
      isFiltered,
      filterReason,
    };

    this.jsonlBuffer.push(entry);

    return { messageId: message.id, filePath };
  }

  async flush(): Promise<void> {
    if (this.jsonlBuffer.length === 0) return;

    const dateStr = this.getDateStr();
    const dirPath = path.join(this.logDir, dateStr);
    this.ensureDir(dirPath);

    const jsonlPath = path.join(dirPath, 'chat-data.jsonl');
    const lines = this.jsonlBuffer.map(e => JSON.stringify(e)).join('\n') + '\n';

    try {
      fs.appendFileSync(jsonlPath, lines, 'utf-8');
      this.jsonlBuffer = [];
    } catch (error) {
      logger.error('JSONL 로그 쓰기 실패', { error });
    }
  }

  destroy(): void {
    clearInterval(this.flushInterval);
    this.flush();
  }

  private ensureDir(dirPath: string): void {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  private getDateStr(): string {
    const now = new Date();
    return now.toISOString().split('T')[0];
  }

  private getTimeStr(date: Date): string {
    return date.toTimeString().split(' ')[0]; // HH:mm:ss
  }

  private formatBadges(message: TwitchChatMessage): string {
    const parts: string[] = [];
    if (message.isMod) parts.push('[MOD]');
    if (message.isSubscriber) parts.push('[SUB]');
    if (message.isVIP) parts.push('[VIP]');
    return parts.length > 0 ? parts.join('') + ' ' : '';
  }
}
