export interface TwitchChatMessage {
  id: string;
  channel: string;
  username: string;
  displayName: string;
  userId: string;
  text: string;
  timestamp: Date;
  tags: Record<string, unknown>;
  isMod: boolean;
  isSubscriber: boolean;
  isVIP: boolean;
  isSelf: boolean;
  badges: Record<string, string>;
}

export interface ValidatedMessage extends TwitchChatMessage {
  validatedAt: Date;
  validationScore: number;
  isGameCommand: boolean;
  sentiment?: 'positive' | 'neutral' | 'negative';
}

export interface ChatLogEntry {
  timestamp: string;
  channel: string;
  username: string;
  displayName: string;
  userId: string;
  message: string;
  badges: string[];
  isFiltered: boolean;
  filterReason?: string;
}

export interface ChatSummary {
  period: {
    start: Date;
    end: Date;
  };
  totalMessages: number;
  uniqueUsers: number;
  topTopics: string[];
  topUsers: Array<{
    username: string;
    messageCount: number;
  }>;
  sentiment: 'positive' | 'neutral' | 'negative';
}

export interface FilterResult {
  isValid: boolean;
  reason?: string;
}
