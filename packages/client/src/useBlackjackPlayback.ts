import { useFrame, useThree } from "@react-three/fiber";
import {
  type BlackjackView,
  blackjackMotionRate,
  type TableStep,
  tableOnArrival,
  tableSteps,
} from "@tabletop-arcade/shared";
import { useLayoutEffect, useRef, useState } from "react";
import type { BlackjackUpdates } from "./blackjackUpdates";

export function useBlackjackPlayback(updates: BlackjackUpdates) {
  const [presentation, show] = useState<{
    view: BlackjackView;
    step?: TableStep;
  }>(() => ({ view: tableOnArrival(updates.current) }));
  const elapsed = useRef(0);
  const lastFrame = useRef<number | null>(null);
  const advance = useRef<(step: TableStep) => void>(null);
  const invalidate = useThree(({ invalidate }) => invalidate);
  const { step } = presentation;

  useLayoutEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const queued: TableStep[] = [];
    let source = updates.current;
    let current: TableStep | undefined;

    function advanceStep() {
      current = queued.shift();
      show({ view: current?.after ?? tableOnArrival(source), step: current });
    }

    function reset() {
      queued.length = 0;
      advanceStep();
    }

    advance.current = (rendered) => {
      if (rendered === current) advanceStep();
    };
    reset();
    const unsubscribe = updates.subscribe((next) => {
      const previous = source;
      source = next;
      if (preference.matches) {
        reset();
        return;
      }
      if (next.change?.type === "reset") {
        queued.length = 0;
        current = undefined;
      }
      queued.push(...tableSteps(previous, next));
      if (!current) advanceStep();
    });
    // A preference change takes effect immediately, including during a deal.
    preference.addEventListener("change", reset);
    return () => {
      unsubscribe();
      preference.removeEventListener("change", reset);
    };
  }, [updates]);

  useLayoutEffect(() => {
    if (step) {
      elapsed.current = 0;
      lastFrame.current = null;
    }
    invalidate();
  }, [step, invalidate]);

  useFrame(() => {
    if (!step || elapsed.current >= step.duration) return;
    const now = performance.now();
    if (lastFrame.current !== null) {
      const delta =
        (now - lastFrame.current) * blackjackMotionRate(step.after.fastMotion);
      elapsed.current = Math.min(step.duration, elapsed.current + delta);
    }
    lastFrame.current = now;
    if (elapsed.current >= step.duration) advance.current?.(step);
    else invalidate();
  }, -1);

  return { ...presentation, elapsed };
}
