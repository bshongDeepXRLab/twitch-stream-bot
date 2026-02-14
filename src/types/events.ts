import { TwitchChatMessage, ValidatedMessage, ChatSummary } from './chat';
import { GameCommand, GameEvent } from './game';
import { AgentStatus } from './agent';

export interface RuleViolation {
  rule: string;
  severity: 'low' | 'medium' | 'high';
  details: string;
}

export type ModerationAction =
  | { type: 'warn' }
  | { type: 'delete' }
  | { type: 'timeout'; durationSeconds: number }
  | { type: 'ban'; reason: string };

export interface EventMap {
  // Twitch raw
  'twitch:raw-message': TwitchChatMessage;
  'twitch:connected': { channels: string[] };
  'twitch:disconnected': { reason: string };

  // ChatCollector
  'chat:valid-message': TwitchChatMessage;
  'chat:filtered-out': { message: TwitchChatMessage; reason: string };
  'chat:logged': { messageId: string; filePath: string };
  'chat:summary': ChatSummary;

  // ChatValidation
  'validation:passed': ValidatedMessage;
  'validation:failed': {
    message: TwitchChatMessage;
    violations: RuleViolation[];
    action: ModerationAction;
  };
  'validation:bot-response-checked': {
    originalResponse: string;
    isClean: boolean;
    sanitizedResponse?: string;
    targetMessage?: ValidatedMessage;
  };

  // GameInteraction
  'game:command-received': GameCommand;
  'game:event': GameEvent;

  // Response
  'response:chat-selected': { message: ValidatedMessage; reason: string };
  'response:generated': { text: string; targetMessage: ValidatedMessage };
  'response:sent': { text: string; channel: string; audioPath?: string };
  'response:tts-ready': { text: string; audioPath: string };

  // System
  'system:error': { agent: string; error: Error; context?: string };
  'system:agent-status': AgentStatus;
  'system:shutdown': { reason: string };
}
