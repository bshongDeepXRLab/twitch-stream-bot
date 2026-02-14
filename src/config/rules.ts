import { ModerationConfig } from '../types/config';

export const DEFAULT_MODERATION: ModerationConfig = {
  enableProfanityFilter: true,
  enableSpamDetection: true,
  enableLinkBlocking: true,
  profanityWordList: [
    // 한국어 비속어 (기본 목록 - 필요에 따라 확장)
    '시발', '씨발', 'ㅅㅂ', 'ㅂㅅ', '병신', 'ㅄ',
    '지랄', 'ㅈㄹ', '개새끼', '미친놈', '미친년',
    '꺼져', '닥쳐', '죽어',
    // 영어 비속어
    'fuck', 'shit', 'damn', 'bitch', 'asshole',
    'dick', 'pussy', 'bastard', 'nigger', 'faggot',
  ],
  spamThreshold: 5,
  maxMessageRatePerUser: 3,
  capsLockThreshold: 0.7,
  timeoutDurations: {
    low: 30,
    medium: 300,
    high: 86400,
  },
};

export const KNOWN_BOT_NAMES = [
  'nightbot', 'streamelements', 'streamlabs',
  'moobot', 'fossabot', 'wizebot', 'coebot',
  'phantombot', 'deepbot', 'stay_hydrated_bot',
];

export const URL_PATTERN = /https?:\/\/[^\s]+|www\.[^\s]+/gi;
