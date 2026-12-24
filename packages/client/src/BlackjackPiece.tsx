import { useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { type Group, MathUtils } from "three";
import type { Point } from "./blackjackLayout";

type Pose = { position: Point; angle?: number; flip?: number; scale?: number };

export function MovingPiece({
  children,
  from,
  to,
  elapsed,
  duration,
  delay = 0,
  lift = 0,
  deal = false,
  hideOnArrival = false,
  spin = 0,
  hitTarget = false,
}: {
  children: ReactNode;
  from?: Pose;
  to: Pose;
  elapsed: RefObject<number>;
  duration: number;
  delay?: number;
  lift?: number;
  deal?: boolean;
  hideOnArrival?: boolean;
  spin?: number;
  hitTarget?: boolean;
}) {
  const group = useRef<Group>(null);

  const hovered = useRef(false);
  const elevation = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  function place(time: number) {
    const object = group.current;
    if (!object) return;
    const start = from ?? to;
    const progress = from
      ? MathUtils.clamp((time - delay) / duration, 0, 1)
      : 1;
    const eased = 1 - (1 - progress) ** 2;
    object.visible =
      (!deal || time >= delay) && (!hideOnArrival || progress < 1);
    object.position.set(
      MathUtils.lerp(start.position[0], to.position[0], eased),
      MathUtils.lerp(start.position[1], to.position[1], eased) +
        Math.sin(Math.PI * progress) * lift +
        elevation.current * 0.23,
      MathUtils.lerp(start.position[2], to.position[2], eased),
    );
    const turn = deal ? MathUtils.smoothstep(progress, 0.48, 1) : eased;
    object.rotation.set(
      elevation.current * 0.3,
      MathUtils.lerp(start.angle ?? 0, to.angle ?? 0, eased) +
        Math.sin(Math.PI * progress) * spin,
      MathUtils.lerp(start.flip ?? 0, to.flip ?? 0, turn),
      "YXZ",
    );
    object.scale.setScalar(
      MathUtils.lerp(start.scale ?? 1, to.scale ?? 1, eased) *
        (1 + elevation.current * 0.19),
    );
  }

  useLayoutEffect(() => place(elapsed.current));
  useFrame((_, dt) => {
    const goal = hovered.current && hitTarget ? 1 : 0;
    if (elevation.current !== goal) {
      elevation.current = MathUtils.damp(
        elevation.current,
        goal,
        18,
        Math.min(dt, 0.04),
      );
      if (Math.abs(elevation.current - goal) < 0.004) elevation.current = goal;
      invalidate();
      place(elapsed.current);
    } else if (from) place(elapsed.current);
  });

  return (
    <group
      ref={group}
      userData={{ hitTarget }}
      onPointerOver={
        hitTarget
          ? () => {
              hovered.current = true;
              invalidate();
            }
          : undefined
      }
      onPointerOut={() => {
        hovered.current = false;
        invalidate();
      }}
    >
      {children}
    </group>
  );
}
