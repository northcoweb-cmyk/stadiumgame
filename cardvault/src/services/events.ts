// Lightweight game event queue. Pure game logic emits events (level ups,
// achievements, set completions...) and the UI layer drains them into toasts.

export type GameEvent =
  | { kind: 'level-up'; level: number; title: string; cash: number }
  | { kind: 'achievement'; id: string; title: string; cash: number }
  | { kind: 'set-complete'; setId: string; name: string }
  | { kind: 'listing-sold'; text: string; amount: number }
  | { kind: 'grade-ready'; count: number }
  | { kind: 'trade-offer'; npcName: string }
  | { kind: 'info'; text: string };

let queue: GameEvent[] = [];

export function emit(e: GameEvent) {
  queue.push(e);
}

export function drainEvents(): GameEvent[] {
  const out = queue;
  queue = [];
  return out;
}
