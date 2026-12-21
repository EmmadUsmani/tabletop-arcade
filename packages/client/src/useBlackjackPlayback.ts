import { useFrame, useThree } from "@react-three/fiber";
import {
  type BlackjackView,
  blackjackMotionRate,
  type TableStep,
  tableOnArrival,
  tableSteps,
} from "@tabletop-arcade/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { blackjackSounds } from "./blackjackSounds";
import type { BlackjackUpdates } from "./blackjackUpdates";
import { sound } from "./sound";

export function useBlackjackPlayback(updates: BlackjackUpdates) {
  const [presentation, show] = useState<{
    view: BlackjackView;
    step?: TableStep;
  }>(() => ({ view: tableOnArrival(updates.current) }));
  const elapsed = useRef(0);
  const lastFrame = useRef<number | null>(null);
  const cues = useRef<ReturnType<typeof blackjackSounds>>([]);
  const nextCue = useRef(0);
  const advance = useRef<(step: TableStep) => void>(null);
  const invalidate = useThree(({ invalidate }) => invalidate);
  const { step } = presentation;

  useLayoutEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const queued: TableStep[] = [];
    let source = updates.current;
    let current: TableStep | undefined;
    let finished = source.phase === "finished";

    function advanceStep() {
      current = queued.shift();
      if (!current) {
        if (source.phase === "finished" && !finished) sound.play("game-over");
        finished = source.phase === "finished";
      }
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
        const clips = new Set(
          tableSteps(previous, next)
            .flatMap(blackjackSounds)
            .map(({ clip }) => clip),
        );
        for (const clip of clips) sound.play(clip);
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
    elapsed.current = 0;
    lastFrame.current = null;
    cues.current = step ? blackjackSounds(step) : [];
    nextCue.current = 0;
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
    for (
      let cue = cues.current[nextCue.current];
      cue && cue.at <= elapsed.current;
      cue = cues.current[nextCue.current]
    ) {
      sound.play(cue.clip);
      nextCue.current += 1;
    }
    if (elapsed.current >= step.duration) advance.current?.(step);
    else invalidate();
  }, -1);

  return { ...presentation, elapsed };
}
