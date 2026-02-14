import * as express from 'express';
import * as http from 'http';
import * as WebSocket from 'ws';
import * as path from 'path';
import { WebServerConfig } from '../../types/config';
import { GameEvent } from '../../types/game';
import { createLogger } from '../../utils/logger';

const logger = createLogger('GameServer');

export class GameServer {
  private app: express.Express;
  private server: http.Server;
  private wss: WebSocket.Server;
  private config: WebServerConfig;
  private clients: Set<WebSocket.WebSocket> = new Set();

  constructor(config: WebServerConfig) {
    this.config = config;
    this.app = express.default();
    this.server = http.createServer(this.app);
    this.wss = new WebSocket.WebSocketServer({ server: this.server });

    this.setupRoutes();
    this.setupWebSocket();
  }

  private setupRoutes(): void {
    const publicDir = path.join(__dirname, '../../web/public');
    this.app.use(express.static(publicDir));

    this.app.get('/health', (_req, res) => {
      res.json({
        status: 'ok',
        clients: this.clients.size,
      });
    });
  }

  private setupWebSocket(): void {
    this.wss.on('connection', (ws) => {
      this.clients.add(ws);
      logger.info(`OBS 오버레이 연결: ${this.clients.size}개`);

      ws.on('close', () => {
        this.clients.delete(ws);
        logger.info(`OBS 오버레이 연결 해제: ${this.clients.size}개`);
      });

      ws.on('error', (error) => {
        logger.error('WebSocket 오류', { error: error.message });
        this.clients.delete(ws);
      });
    });
  }

  broadcast(event: GameEvent): void {
    const message = JSON.stringify(event);
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    }
  }

  async start(): Promise<void> {
    return new Promise((resolve) => {
      this.server.listen(this.config.port, this.config.host, () => {
        logger.info(
          `게임 서버 시작: http://${this.config.host}:${this.config.port}`
        );
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    for (const client of this.clients) {
      client.close();
    }
    this.clients.clear();

    return new Promise((resolve, reject) => {
      this.server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}
