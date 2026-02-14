export interface AppConfig {
  twitch: TwitchConfig;
  openai: OpenAIConfig;
  tts: TTSConfig;
  game: GameConfig;
  web: WebServerConfig;
  logging: LoggingConfig;
  persona: PersonaConfig;
  moderation: ModerationConfig;
}

export interface TwitchConfig {
  username: string;
  oauthToken: string;
  channels: string[];
  clientId: string;
  rateLimitMs: number;
}

export interface OpenAIConfig {
  apiKey: string;
  model: string;
  maxTokens: number;
  temperature: number;
}

export interface TTSConfig {
  voice: string;
  rate: string;
  pitch: string;
  volume: string;
  outputDir: string;
  maxConcurrent: number;
}

export interface GameConfig {
  commandPrefix: string;
  mineCommand: string;
  mineCooldownMs: number;
  baseResources: number;
  levelUpThreshold: number;
  saveIntervalMs: number;
  dataFilePath: string;
}

export interface WebServerConfig {
  port: number;
  host: string;
}

export interface LoggingConfig {
  level: 'debug' | 'info' | 'warn' | 'error';
  chatLogDir: string;
  rotateDaily: boolean;
  maxFileSizeMb: number;
}

export interface PersonaConfig {
  name: string;
  personality: string;
  greetingMessage: string;
  responseStyle: string;
  forbiddenTopics: string[];
  language: 'ko' | 'en' | 'ja';
}

export interface ModerationConfig {
  enableProfanityFilter: boolean;
  enableSpamDetection: boolean;
  enableLinkBlocking: boolean;
  profanityWordList: string[];
  spamThreshold: number;
  maxMessageRatePerUser: number;
  capsLockThreshold: number;
  timeoutDurations: {
    low: number;
    medium: number;
    high: number;
  };
}
