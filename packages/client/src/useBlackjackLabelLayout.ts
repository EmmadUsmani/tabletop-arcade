import { type RefObject, useLayoutEffect } from "react";

type Box = { x: number; y: number; width: number; height: number };

function clamp(value: number, max: number, gap: number) {
  return Math.max(gap, Math.min(value, max));
}

function overlaps(a: Box, b: Box, gap: number) {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  );
}

function placeLabel(
  box: Box,
  { width, height }: Pick<Box, "width" | "height">,
  occupied: Box[],
  horizontalWeight: number,
  gap: number,
): Box | undefined {
  const maxX = width - box.width - gap;
  const maxY = height - box.height - gap;
  const nearest = {
    ...box,
    x: clamp(box.x, maxX, gap),
    y: clamp(box.y, maxY, gap),
  };
  if (!occupied.some((other) => overlaps(nearest, other, gap))) return nearest;

  // The closest free position is at the anchor or on the edge of an obstacle.
  const xs = [nearest.x, gap, maxX];
  const ys = [nearest.y, gap, maxY];
  for (const other of occupied) {
    xs.push(other.x - box.width - gap, other.x + other.width + gap);
    ys.push(other.y - box.height - gap, other.y + other.height + gap);
  }

  let best: Box | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const x of xs) {
    if (x < gap || x > maxX) continue;
    for (const y of ys) {
      if (y < gap || y > maxY) continue;
      const distance = horizontalWeight * (x - box.x) ** 2 + (y - box.y) ** 2;
      if (distance >= bestDistance) continue;
      const candidate = { ...box, x, y };
      if (occupied.some((other) => overlaps(candidate, other, gap))) continue;
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

export function useBlackjackLabelLayout(
  ref: RefObject<HTMLDivElement | null>,
  enabled: boolean,
) {
  useLayoutEffect(() => {
    const layer = ref.current;
    if (!enabled || !layer) return;
    let frame = 0;
    let measured = new Set<Element>();

    const layout = () => {
      frame = 0;
      const surface = layer.getBoundingClientRect();
      const gap =
        surface.height <= 480 && surface.width > surface.height ? 2 : 4;
      const nextMeasured = new Set<Element>();
      const hud = layer
        .closest(".room-screen")
        ?.querySelectorAll(
          ".room-identity, .room-tools, .blackjack-controls, .blackjack-scoreboard",
        );
      const occupied: Box[] = Array.from(hud ?? [], (panel) => {
        nextMeasured.add(panel);
        const box = panel.getBoundingClientRect();
        return {
          x: box.x - surface.x,
          y: box.y - surface.y,
          width: box.width,
          height: box.height,
        };
      });
      const labels = Array.from(layer.children).flatMap((anchor) => {
        const label = anchor.querySelector<HTMLElement>(".table-label");
        if (!label) return [];
        nextMeasured.add(label);
        const { offsetWidth: width, offsetHeight: height } = label;
        if (!width || !height) return [];
        const point = anchor.getBoundingClientRect();
        return [
          {
            label,
            priority: label.matches(".table-standings, .table-dealer-label")
              ? 0
              : label.matches(".table-seat-label")
                ? 1
                : 2,
            box: {
              x: point.x - surface.x - width / 2,
              y: point.y - surface.y - height / 2,
              width,
              height,
            },
          },
        ];
      });
      for (const label of measured) {
        if (!nextMeasured.has(label)) sizes.unobserve(label);
      }
      for (const element of nextMeasured) {
        if (!measured.has(element)) sizes.observe(element);
      }
      measured = nextMeasured;

      // Reserve the dealer and seat labels before placing nearby hand totals.
      for (const { label, box } of labels.sort(
        (a, b) => a.priority - b.priority || b.box.width - a.box.width,
      )) {
        // Keep split totals aligned with the cards they describe when possible.
        const horizontalWeight = label.matches(".table-split-hand-label")
          ? 4
          : 1;
        // Use tighter spacing when the HUD leaves only narrow openings.
        const placed = placeLabel(
          box,
          surface,
          occupied,
          horizontalWeight,
          gap,
        ) ??
          placeLabel(box, surface, occupied, horizontalWeight, 1) ?? {
            ...box,
            x: clamp(box.x, surface.width - box.width - 1, 1),
            y: clamp(box.y, surface.height - box.height - 1, 1),
          };
        occupied.push(placed);
        label.style.translate = `${placed.x - box.x}px ${placed.y - box.y}px`;
      }
    };

    function schedule() {
      if (!frame) frame = requestAnimationFrame(layout);
    }

    // Drei moves the outer anchors when the camera updates. Label sizes can
    // change separately when a cue appears or a seat's wager changes.
    const sizes = new ResizeObserver(schedule);
    const anchors = new MutationObserver((changes) => {
      if (
        changes.some(
          ({ type, target }) =>
            type === "childList" || target.parentNode === layer,
        )
      )
        schedule();
    });
    sizes.observe(layer);
    anchors.observe(layer, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      anchors.disconnect();
      sizes.disconnect();
    };
  }, [enabled, ref]);
}
