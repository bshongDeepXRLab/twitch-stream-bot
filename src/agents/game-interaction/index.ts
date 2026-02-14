import { BaseAgent } from '../base-agent';
import { GameStateManager } from './game-state';
import { GameLogic } from './game-logic';
import { GameServer } from './game-server';
import { ValidatedMessage } from '../../types/chat';
import { GameCommand } from '../../types/game';

export class GameInteractionAgent extends BaseAgent {
  readonly name = 'GameInteraction';

  private gameState!: GameStateManager;
  private gameLogic!: GameLogic;
  private gameServer!: GameServer;

  protected async onStart(): Promise<void> {
    this.gameState = new GameStateManager(this.config.game);
    await this.gameState.loadFromDisk();
    this.gameState.startAutoSave();

    this.gameLogic = new GameLogic(this.config.game, this.gameState);
    this.gameServer = new GameServer(this.config.web);
    await this.gameServer.start();

    // 검증 통과한 게임 명령만 처리
    this.eventBus.on('validation:passed', async (message) => {
      if (!message.isGameCommand) return;
      await this.handleGameCommand(message);
    });
  }

  private async handleGameCommand(message: ValidatedMessage): Promise<void> {
    this._messagesProcessed++;

    const command = this.parseCommand(message);
    if (!command) return;

    this.eventBus.emit('game:command-received', command);

    let events;
    switch (command.type) {
      case 'mine':
        events = this.gameLogic.mine(command.userId, command.username);
        break;
      case 'status':
        events = [this.gameLogic.getStatusEvent(command.userId, command.username)];
        break;
      case 'leaderboard':
        events = [this.gameLogic.getLeaderboardEvent()];
        break;
      case 'upgrade':
        events = this.gameLogic.upgrade(command.userId, command.username);
        break;
      default:
        return;
    }

    for (const event of events) {
      this.eventBus.emit('game:event', event);
      this.gameServer.broadcast(event);
    }
  }

  private parseCommand(message: ValidatedMessage): GameCommand | null {
    const prefix = this.config.game.commandPrefix;
    if (!message.text.startsWith(prefix)) return null;

    const parts = message.text.slice(prefix.length).trim().split(/\s+/);
    const commandName = parts[0]?.toLowerCase();

    const typeMap: Record<string, GameCommand['type']> = {
      [this.config.game.mineCommand]: 'mine',
      'dig': 'mine',
      'status': 'status',
      'stat': 'status',
      'rank': 'leaderboard',
      'leaderboard': 'leaderboard',
      'top': 'leaderboard',
      'upgrade': 'upgrade',
      'up': 'upgrade',
    };

    const type = typeMap[commandName];
    if (!type) return null;

    return {
      type,
      userId: message.userId,
      username: message.username,
      args: parts.slice(1),
      timestamp: new Date(),
    };
  }

  protected async onStop(): Promise<void> {
    this.gameState.destroy();
    await this.gameServer.stop();
  }
}
