import { EventBus } from '../services/event-bus';

export interface AgentStatus {
  name: string;
  running: boolean;
  uptime: number;
  messagesProcessed: number;
  lastError?: string;
  lastErrorAt?: Date;
}

export interface IAgent {
  readonly name: string;
  start(eventBus: EventBus): Promise<void>;
  stop(): Promise<void>;
  getStatus(): AgentStatus;
}
