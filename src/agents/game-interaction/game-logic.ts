import { GameConfig } from '../../types/config';
import { GameEvent, PlayerState } from '../../types/game';
import { GameStateManager } from './game-state';

const ITEMS = [
  { id: 'diamond', name: '다이아몬드', rarity: 'legendary' as const, effect: '자원 2배', chance: 0.01 },
  { id: 'gold', name: '금광석', rarity: 'epic' as const, effect: '자원 +50', chance: 0.03 },
  { id: 'emerald', name: '에메랄드', rarity: 'rare' as const, effect: '경험치 2배', chance: 0.05 },
  { id: 'iron', name: '철광석', rarity: 'uncommon' as const, effect: '자원 +20', chance: 0.10 },
  { id: 'stone', name: '특수 돌', rarity: 'common' as const, effect: '자원 +5', chance: 0.15 },
];

export class GameLogic {
  private config: GameConfig;
  private stateManager: GameStateManager;

  constructor(config: GameConfig, stateManager: GameStateManager) {
    this.config = config;
    this.stateManager = stateManager;
  }

  mine(userId: string, username: string): GameEvent[] {
    const player = this.stateManager.getOrCreatePlayer(userId, username);
    const events: GameEvent[] = [];
    const now = Date.now();

    // 쿨다운 검사
    if (player.lastMineAt && now - player.lastMineAt < this.config.mineCooldownMs) {
      const remaining = Math.ceil(
        (this.config.mineCooldownMs - (now - player.lastMineAt)) / 1000
      );
      events.push({
        type: 'cooldown_active',
        userId,
        username,
        data: { remainingSeconds: remaining },
        timestamp: new Date(),
      });
      return events;
    }

    // 채굴 시작
    const x = Math.random() * 100;
    const power = 1 + player.pickaxeLevel * 0.5;
    const baseResources = this.config.baseResources;
    const resourcesGained = Math.floor(
      baseResources * power * (0.5 + Math.random())
    );
    const expGained = Math.floor(10 + Math.random() * 10);

    // 깊이 증가
    const depthIncrease = Math.floor(1 + player.pickaxeLevel * 0.3);

    events.push({
      type: 'mine_hit',
      userId,
      username,
      data: {
        x,
        y: player.depth,
        power,
        resourcesGained,
        depth: player.depth + depthIncrease,
      },
      timestamp: new Date(),
    });

    // 상태 업데이트
    let newResources = player.resources + resourcesGained;
    let newExp = player.experience + expGained;
    const newDepth = player.depth + depthIncrease;

    // 아이템 드롭 체크
    const droppedItem = this.checkItemDrop(player);
    if (droppedItem) {
      events.push({
        type: 'item_found',
        userId,
        username,
        data: {
          itemId: droppedItem.id,
          itemName: droppedItem.name,
          rarity: droppedItem.rarity,
          effect: droppedItem.effect,
        },
        timestamp: new Date(),
      });

      // 아이템 효과 적용
      switch (droppedItem.id) {
        case 'diamond': newResources *= 2; break;
        case 'gold': newResources += 50; break;
        case 'emerald': newExp *= 2; break;
        case 'iron': newResources += 20; break;
        case 'stone': newResources += 5; break;
      }
    }

    // 레벨업 체크
    const levelUpThreshold = player.level * this.config.levelUpThreshold;
    let newLevel = player.level;
    if (newExp >= levelUpThreshold) {
      newLevel = player.level + 1;
      newExp = newExp - levelUpThreshold;

      events.push({
        type: 'level_up',
        userId,
        username,
        data: {
          previousLevel: player.level,
          newLevel,
          unlockedFeature: this.getUnlockedFeature(newLevel),
        },
        timestamp: new Date(),
      });
    }

    // 플레이어 상태 저장
    this.stateManager.updatePlayer(userId, {
      resources: newResources,
      experience: newExp,
      level: newLevel,
      totalMined: player.totalMined + 1,
      depth: newDepth,
      lastMineAt: now,
      items: droppedItem
        ? [...player.items, droppedItem.id]
        : player.items,
    });

    return events;
  }

  upgrade(userId: string, username: string): GameEvent[] {
    const player = this.stateManager.getPlayer(userId);
    if (!player) {
      return [{
        type: 'upgrade_fail',
        userId,
        username,
        data: { reason: '플레이어 데이터가 없습니다. 먼저 !mine을 입력하세요.' },
        timestamp: new Date(),
      }];
    }

    const cost = player.pickaxeLevel * 50;
    if (player.resources < cost) {
      return [{
        type: 'upgrade_fail',
        userId,
        username,
        data: {
          reason: `자원이 부족합니다. 필요: ${cost}, 보유: ${player.resources}`,
          cost,
          currentResources: player.resources,
        },
        timestamp: new Date(),
      }];
    }

    const newPickaxeLevel = player.pickaxeLevel + 1;
    this.stateManager.updatePlayer(userId, {
      pickaxeLevel: newPickaxeLevel,
      resources: player.resources - cost,
    });

    return [{
      type: 'upgrade_success',
      userId,
      username,
      data: {
        newPickaxeLevel,
        cost,
        remainingResources: player.resources - cost,
      },
      timestamp: new Date(),
    }];
  }

  getStatusEvent(userId: string, username: string): GameEvent {
    const player = this.stateManager.getOrCreatePlayer(userId, username);
    return {
      type: 'status_report',
      userId,
      username,
      data: {
        level: player.level,
        experience: player.experience,
        resources: player.resources,
        pickaxeLevel: player.pickaxeLevel,
        totalMined: player.totalMined,
        depth: player.depth,
        items: player.items.length,
      },
      timestamp: new Date(),
    };
  }

  getLeaderboardEvent(): GameEvent {
    const leaderboard = this.stateManager.getLeaderboard();
    return {
      type: 'leaderboard_update',
      userId: 'system',
      username: 'system',
      data: {
        rankings: leaderboard.map((p, i) => ({
          rank: i + 1,
          username: p.username,
          score: p.resources,
          level: p.level,
        })),
      },
      timestamp: new Date(),
    };
  }

  private checkItemDrop(player: PlayerState): typeof ITEMS[number] | null {
    // 깊이와 레벨에 따라 드롭 확률 보정
    const depthBonus = Math.min(player.depth / 1000, 0.5);

    for (const item of ITEMS) {
      const adjustedChance = item.chance + depthBonus * item.chance;
      if (Math.random() < adjustedChance) {
        return item;
      }
    }
    return null;
  }

  private getUnlockedFeature(level: number): string | undefined {
    const features: Record<number, string> = {
      5: '자동 채굴 보너스 활성화',
      10: '희귀 아이템 드롭률 증가',
      15: '곡괭이 업그레이드 할인',
      20: '전설 아이템 드롭 가능',
    };
    return features[level];
  }
}
