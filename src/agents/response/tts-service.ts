import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { TTSConfig } from '../../types/config';
import { createLogger } from '../../utils/logger';

const logger = createLogger('TTSService');

export class TTSService {
  private config: TTSConfig;
  private queue: Array<{ text: string; resolve: (path: string) => void; reject: (err: Error) => void }> = [];
  private activeCount = 0;

  constructor(config: TTSConfig) {
    this.config = config;
    this.ensureDir(config.outputDir);
  }

  async synthesize(text: string): Promise<string> {
    return new Promise((resolve, reject) => {
      this.queue.push({ text, resolve, reject });
      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.activeCount >= this.config.maxConcurrent || this.queue.length === 0) {
      return;
    }

    const item = this.queue.shift();
    if (!item) return;

    this.activeCount++;

    try {
      const audioPath = await this.generateAudio(item.text);
      item.resolve(audioPath);
    } catch (error) {
      item.reject(error as Error);
    } finally {
      this.activeCount--;
      this.processQueue();
    }
  }

  private async generateAudio(text: string): Promise<string> {
    const fileName = `tts-${uuidv4()}.mp3`;
    const filePath = path.join(this.config.outputDir, fileName);

    try {
      const { MsEdgeTTS, OUTPUT_FORMAT } = await import('node-edge-tts');

      const tts = new MsEdgeTTS();
      await tts.setMetadata(
        this.config.voice,
        OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3
      );

      const readable = tts.toStream(text);

      return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];

        readable.on('data', (chunk: Buffer) => {
          chunks.push(chunk);
        });

        readable.on('close', () => {
          const buffer = Buffer.concat(chunks);
          fs.writeFileSync(filePath, buffer);
          logger.info(`TTS 생성: ${filePath} (${buffer.length} bytes)`);
          resolve(filePath);
        });

        readable.on('error', (err: Error) => {
          logger.error('TTS 스트림 오류', { error: err.message });
          reject(err);
        });
      });
    } catch (error) {
      logger.error('TTS 생성 실패, 대체 방식 시도', { error });

      // 폴백: 빈 파일 생성 (TTS 없이 텍스트만 전송)
      fs.writeFileSync(filePath, '');
      return filePath;
    }
  }

  async cleanup(): Promise<void> {
    // 오래된 TTS 파일 정리 (1시간 이상)
    try {
      const files = fs.readdirSync(this.config.outputDir);
      const now = Date.now();

      for (const file of files) {
        if (!file.startsWith('tts-')) continue;
        const filePath = path.join(this.config.outputDir, file);
        const stat = fs.statSync(filePath);

        if (now - stat.mtimeMs > 3600_000) {
          fs.unlinkSync(filePath);
        }
      }
    } catch (error) {
      logger.error('TTS 파일 정리 실패', { error });
    }
  }

  private ensureDir(dirPath: string): void {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }
}
