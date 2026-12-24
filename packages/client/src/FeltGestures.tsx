import { useEffect, useRef } from "react";
import type { BlackjackControls } from "./useBlackjackControls";
export function ChipRack({ controls }: { controls: BlackjackControls }) {
  return (
    <div className="rack">
      {[1, 5, 10, 25, 50, 100].map((value) => (
        <button
          type="button"
          key={value}
          className="token"
          aria-label={`Bet ${value} chips`}
          onClick={() => {
            const input = controls.betForm.current?.querySelector("input");
            if (input) {
              input.value = String(value);
              controls.onBet?.();
            }
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const el = e.currentTarget;
            if (!el.hasPointerCapture(e.pointerId)) return;
            el.style.transform = `translate(${e.clientX - el.offsetLeft - el.offsetWidth / 2}px,${e.clientY - el.offsetTop - el.offsetHeight / 2}px) rotate(15deg)`;
          }}
          onLostPointerCapture={(e) => {
            e.currentTarget.style.transform = "";
          }}
        >
          {value}
        </button>
      ))}
    </div>
  );
}
export function Signals({ controls }: { controls: BlackjackControls }) {
  const label = useRef<HTMLDivElement>(null);
  const current = useRef(controls);
  current.current = controls;
  useEffect(() => {
    const canvas = document.querySelector(".room-scene");
    if (!canvas) return;
    let stroke: { x: number; y: number; id: number } | undefined;
    function start(e: PointerEvent) {
      if (
        !e.isPrimary ||
        e.button !== 0 ||
        !(e.target instanceof HTMLCanvasElement)
      )
        return;
      stroke = { x: e.clientX, y: e.clientY, id: e.pointerId };
    }
    function track(e: PointerEvent) {
      if (!stroke || e.pointerId !== stroke.id || !label.current) return;
      const dx = e.clientX - stroke.x,
        dy = e.clientY - stroke.y;
      const action =
        Math.abs(dx) > Math.max(70, Math.abs(dy))
          ? "stand"
          : dy > 60
            ? "hit"
            : undefined;
      const el = label.current;
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
      el.hidden = !action;
      el.textContent = action === "stand" ? "Stand" : "Hit";
      if (e.type !== "pointermove") {
        stroke = undefined;
        el.hidden = true;
        if (e.type === "pointerup" && action) current.current.play(action);
      }
    }
    window.addEventListener("pointerdown", start);
    window.addEventListener("pointermove", track);
    window.addEventListener("pointerup", track);
    window.addEventListener("pointercancel", track);
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerup", track);
      window.removeEventListener("pointercancel", track);
    };
  }, []);
  return (
    <>
      <div className="signal" ref={label} hidden />
      <span className="signal-help">↓ Pull for hit  ·  ↔ Sweep to stand</span>
    </>
  );
}
