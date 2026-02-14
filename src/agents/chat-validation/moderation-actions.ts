import { ModerationAction, RuleViolation } from '../../types/events';
import { ModerationConfig } from '../../types/config';

export class ModerationActions {
  private config: ModerationConfig;

  constructor(config: ModerationConfig) {
    this.config = config;
  }

  determineAction(violations: RuleViolation[]): ModerationAction {
    const maxSeverity = this.getMaxSeverity(violations);

    switch (maxSeverity) {
      case 'high':
        return {
          type: 'timeout',
          durationSeconds: this.config.timeoutDurations.high,
        };
      case 'medium':
        return {
          type: 'timeout',
          durationSeconds: this.config.timeoutDurations.medium,
        };
      case 'low':
      default:
        return { type: 'delete' };
    }
  }

  private getMaxSeverity(
    violations: RuleViolation[]
  ): 'low' | 'medium' | 'high' {
    const severityOrder = { high: 3, medium: 2, low: 1 };
    let max: 'low' | 'medium' | 'high' = 'low';

    for (const v of violations) {
      if (severityOrder[v.severity] > severityOrder[max]) {
        max = v.severity;
      }
    }

    return max;
  }
}
