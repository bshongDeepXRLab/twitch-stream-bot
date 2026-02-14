import * as dotenv from 'dotenv';
import { AppConfig } from '../types/config';
import { DEFAULT_PERSONA } from './persona';
import { DEFAULT_MODERATION } from './rules';

dotenv.config();

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`필수 환경 변수 누락: ${key}`);
  return val;
}

function optional(key: string, defaultVal: string): string {
  return process.env[key] ?? defaultVal;
}

function optionalInt(key: string, defaultVal: number): number {
  const val = process.env[key];
  return val ? parseInt(val, 10) : defaultVal;
}

function optionalFloat(key: string, defaultVal: number): number {
  const val = process.env[key];
  return val ? parseFloat(val) : defaultVal;
}

function optionalBool(key: string, defaultVal: boolean): boolean {
  const val = process.env[key];
  if (!val) return defaultVal;
  return val.toLowerCase() === 'true';
}

export function loadConfig(): AppConfig {
  return {
    twitch: {
      username: required('TWITCH_USERNAME'),
      oauthToken: required('TWITCH_OAUTH_TOKEN'),
      channels: required('TWITCH_CHANNELS').split(',').map(c => c.trim()),
      clientId: required('TWITCH_CLIENT_ID'),
      rateLimitMs: optionalInt('TWITCH_RATE_LIMIT_MS', 1200),
    },
    openai: {
      apiKey: required('OPENAI_API_KEY'),
      model: optional('OPENAI_MODEL', 'gpt-4o-mini'),
      maxTokens: optionalInt('OPENAI_MAX_TOKENS', 200),
      temperature: optionalFloat('OPENAI_TEMPERATURE', 0.8),
    },
    tts: {
      voice: optional('TTS_VOICE', 'ko-KR-SunHiNeural'),
      rate: optional('TTS_RATE', '+0%'),
      pitch: optional('TTS_PITCH', '+0%'),
      volume: optional('TTS_VOLUME', '+0%'),
      outputDir: optional('TTS_OUTPUT_DIR', './audio'),
      maxConcurrent: optionalInt('TTS_MAX_CONCURRENT', 2),
    },
    game: {
      commandPrefix: optional('GAME_COMMAND_PREFIX', '!'),
      mineCommand: optional('GAME_MINE_COMMAND', 'mine'),
      mineCooldownMs: optionalInt('GAME_MINE_COOLDOWN_MS', 5000),
      baseResources: optionalInt('GAME_BASE_RESOURCES', 10),
      levelUpThreshold: optionalInt('GAME_LEVELUP_THRESHOLD', 100),
      saveIntervalMs: optionalInt('GAME_SAVE_INTERVAL_MS', 60000),
      dataFilePath: optional('GAME_DATA_FILE', './data/game-state.json'),
    },
    web: {
      port: optionalInt('WEB_PORT', 3000),
      host: optional('WEB_HOST', 'localhost'),
    },
    logging: {
      level: optional('LOG_LEVEL', 'info') as AppConfig['logging']['level'],
      chatLogDir: optional('CHAT_LOG_DIR', './logs'),
      rotateDaily: optionalBool('LOG_ROTATE_DAILY', true),
      maxFileSizeMb: optionalInt('LOG_MAX_FILE_SIZE_MB', 10),
    },
    persona: {
      name: optional('BOT_NAME', DEFAULT_PERSONA.name),
      personality: optional('BOT_PERSONALITY', DEFAULT_PERSONA.personality),
      greetingMessage: optional('BOT_GREETING', DEFAULT_PERSONA.greetingMessage),
      responseStyle: optional('BOT_RESPONSE_STYLE', DEFAULT_PERSONA.responseStyle),
      forbiddenTopics: DEFAULT_PERSONA.forbiddenTopics,
      language: optional('BOT_LANGUAGE', DEFAULT_PERSONA.language) as 'ko' | 'en' | 'ja',
    },
    moderation: {
      enableProfanityFilter: optionalBool('MOD_ENABLE_PROFANITY', DEFAULT_MODERATION.enableProfanityFilter),
      enableSpamDetection: optionalBool('MOD_ENABLE_SPAM', DEFAULT_MODERATION.enableSpamDetection),
      enableLinkBlocking: optionalBool('MOD_ENABLE_LINK_BLOCKING', DEFAULT_MODERATION.enableLinkBlocking),
      profanityWordList: DEFAULT_MODERATION.profanityWordList,
      spamThreshold: optionalInt('MOD_SPAM_THRESHOLD', DEFAULT_MODERATION.spamThreshold),
      maxMessageRatePerUser: optionalInt('MOD_MAX_MSG_RATE_PER_USER', DEFAULT_MODERATION.maxMessageRatePerUser),
      capsLockThreshold: optionalFloat('MOD_CAPS_THRESHOLD', DEFAULT_MODERATION.capsLockThreshold),
      timeoutDurations: {
        low: optionalInt('MOD_TIMEOUT_LOW', DEFAULT_MODERATION.timeoutDurations.low),
        medium: optionalInt('MOD_TIMEOUT_MEDIUM', DEFAULT_MODERATION.timeoutDurations.medium),
        high: optionalInt('MOD_TIMEOUT_HIGH', DEFAULT_MODERATION.timeoutDurations.high),
      },
    },
  };
}
