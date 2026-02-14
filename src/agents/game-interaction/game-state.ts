import * as fs from 'fs';
import * as path from 'path';
import { PlayerState } from '../../types/game';
import { GameConfig } from '../../types/config';
import { createLogger } from '../../utils/logger';

const logger = createLogger('GameState');

export class GameStateManager {
  private players: Map<string, PlayerState> = new Map();
  private config: GameConfig;
  private saveInterval?: ReturnType<typeof setInterval>;

  constructor(config: GameConfig) {
    this.config = config;
  }

  async loadFromDisk(): Promise<void> {
    try {
      if (fs.existsSync(this.config.dataFilePath)) {
        const data = fs.readFileSync(this.config.dataFilePath, 'utf-8');
        const parsed = JSON.parse(data) as Record<string, PlayerState>;
        for (const [id, state] of Object.entries(parsed)) {
          this.players.set(id, state);
        }
        logger.info(`게임 데이터 로드: ${this.players.size}명`);
      }
    } catch (error) {
      logger.error('게임 데이터 로드 실패', { error });
    }
  }

  startAutoSave(): void {
    this.saveInterval = setInterval(() => {
      this.saveToDisk();
    }, this.config.saveIntervalMs);
  }

  async saveToDisk(): Promise<void> {
    try {
      const dir = path.dirname(this.config.dataFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const data: Record<string, PlayerState> = {};
      for (const [id, state] of this.players) {
        data[id] = state;
      }

      fs.writeFileSync(
        this.config.dataFilePath,
        JSON.stringify(data, null, 2),
        'utf-8'
      );
    } catch (error) {
      logger.error('게임 데이터 저장 실패', { error });
    }
  }

  getPlayer(userId: string): PlayerState | undefined {
    return this.players.get(userId);
  }

  getOrCreatePlayer(userId: string, username: string): PlayerState {
    let player = this.players.get(userId);
    if (!player) {
      player = {
        userId,
        username,
        level: 1,
        experience: 0,
        totalMined: 0,
        resources: 0,
        pickaxeLevel: 1,
        depth: 0,
        items: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      this.players.set(userId, player);
    }
    return player;
  }

  updatePlayer(userId: string, updates: Partial<PlayerState>): PlayerState | undefined {
    const player = this.players.get(userId);
    if (!player) return undefined;

    Object.assign(player, updates, { updatedAt: Date.now() });
    return player;
  }

  getLeaderboard(limit = 10): PlayerState[] {
    return Array.from(this.players.values())
      .sort((a, b) => b.resources - a.resources)
      .slice(0, limit);
  }

  destroy(): void {
    if (this.saveInterval) {
      clearInterval(this.saveInterval);
    }
    this.saveToDisk();
  }
}
