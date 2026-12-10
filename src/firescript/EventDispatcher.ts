import type { FireScriptEventType } from '../types/firescript';

export interface DispatchedEvent {
  type: FireScriptEventType;
  argument?: string;
  targetObjectId?: string;
  payload?: Record<string, unknown>;
}

export class FireScriptEventDispatcher {
  private queue: DispatchedEvent[] = [];

  enqueue(event: DispatchedEvent) {
    this.queue.push(event);
  }

  drain(): DispatchedEvent[] {
    if (this.queue.length === 0) return [];
    const items = this.queue;
    this.queue = [];
    return items;
  }

  clear() {
    this.queue = [];
  }
}
