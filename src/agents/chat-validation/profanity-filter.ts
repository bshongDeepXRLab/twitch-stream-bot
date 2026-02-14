import { ModerationConfig } from '../../types/config';

export interface ProfanityResult {
  hasProfanity: boolean;
  severity: 'low' | 'medium' | 'high';
  matched: string[];
}

export class ProfanityFilter {
  private wordList: string[];
  private patterns: RegExp[];

  constructor(config: ModerationConfig) {
    this.wordList = config.profanityWordList.map(w => w.toLowerCase());

    // 각 금지어를 유연한 정규식으로 변환 (글자 사이 특수문자 허용)
    this.patterns = this.wordList.map(word => {
      const chars = word.split('');
      const pattern = chars.join('[\\s\\-_\\.\\*]*');
      return new RegExp(pattern, 'gi');
    });
  }

  check(text: string): ProfanityResult {
    const matched: string[] = [];
    const lowerText = text.toLowerCase();

    // 직접 매칭
    for (const word of this.wordList) {
      if (lowerText.includes(word)) {
        matched.push(word);
      }
    }

    // 패턴 매칭 (변형 감지)
    if (matched.length === 0) {
      for (let i = 0; i < this.patterns.length; i++) {
        if (this.patterns[i].test(text)) {
          matched.push(this.wordList[i]);
        }
        // RegExp 상태 리셋
        this.patterns[i].lastIndex = 0;
      }
    }

    if (matched.length === 0) {
      return { hasProfanity: false, severity: 'low', matched: [] };
    }

    // 심각도 판단: 혐오 표현은 high, 일반 비속어는 medium
    const highSeverityWords = ['nigger', 'faggot', '개새끼'];
    const isHigh = matched.some(w => highSeverityWords.includes(w));

    return {
      hasProfanity: true,
      severity: isHigh ? 'high' : 'medium',
      matched: [...new Set(matched)],
    };
  }

  sanitize(text: string): string {
    let sanitized = text;
    for (const pattern of this.patterns) {
      sanitized = sanitized.replace(pattern, (match) => '*'.repeat(match.length));
      pattern.lastIndex = 0;
    }
    return sanitized;
  }
}
