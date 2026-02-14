import { EventEmitter } from 'events';
import { EventMap } from '../types/events';

export class EventBus {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(50);
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    this.emitter.emit(event as string, payload);
  }

  on<K extends keyof EventMap>(
    event: K,
    handler: (payload: EventMap[K]) => void | Promise<void>
  ): void {
    this.emitter.on(event as string, handler as (...args: unknown[]) => void);
  }

  off<K extends keyof EventMap>(
    event: K,
    handler: (payload: EventMap[K]) => void | Promise<void>
  ): void {
    this.emitter.off(event as string, handler as (...args: unknown[]) => void);
  }

  once<K extends keyof EventMap>(
    event: K,
    handler: (payload: EventMap[K]) => void | Promise<void>
  ): void {
    this.emitter.once(event as string, handler as (...args: unknown[]) => void);
  }

  getListenerCounts(): Record<string, number> {
    const names = this.emitter.eventNames();
    const counts: Record<string, number> = {};
    for (const name of names) {
      counts[name as string] = this.emitter.listenerCount(name);
    }
    return counts;
  }

  removeAllListeners(): void {
    this.emitter.removeAllListeners();
  }
}
