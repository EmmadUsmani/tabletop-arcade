import type { BlackjackView } from "@tabletop-arcade/shared";

export class BlackjackUpdates {
  private listeners = new Set<(view: BlackjackView) => void>();

  constructor(public current: BlackjackView) {}

  publish(view: BlackjackView) {
    if (view.revision <= this.current.revision) return;
    this.current = view;
    for (const listener of this.listeners) listener(view);
  }

  subscribe(listener: (view: BlackjackView) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
