export interface GameCommand {
  type: 'mine' | 'status' | 'leaderboard' | 'upgrade';
  userId: string;
  username: string;
  args: string[];
  timestamp: Date;
}

export interface GameEvent {
  type: 'mine_start' | 'mine_hit' | 'mine_complete'
      | 'item_found' | 'level_up' | 'leaderboard_update'
      | 'status_report' | 'cooldown_active' | 'upgrade_success' | 'upgrade_fail';
  userId: string;
  username: string;
  data: Record<string, unknown>;
  timestamp: Date;
}

export interface MineEventData {
  x: number;
  y: number;
  power: number;
  resourcesGained: number;
  depth: number;
}

export interface ItemEventData {
  itemId: string;
  itemName: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  effect: string;
}

export interface LevelUpData {
  previousLevel: number;
  newLevel: number;
  unlockedFeature?: string;
}

export interface LeaderboardData {
  rankings: Array<{
    rank: number;
    username: string;
    score: number;
    level: number;
  }>;
}

export interface PlayerState {
  userId: string;
  username: string;
  level: number;
  experience: number;
  totalMined: number;
  resources: number;
  pickaxeLevel: number;
  depth: number;
  items: string[];
  lastMineAt?: number;
  createdAt: number;
  updatedAt: number;
}
