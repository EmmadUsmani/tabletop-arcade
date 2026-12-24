import { useFrame } from "@react-three/fiber";
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { type Group, MathUtils } from "three";
import type { Point } from "./blackjackLayout";
import { spark } from "./Reflections";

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
        Math.sin(Math.PI * progress) * lift,
      MathUtils.lerp(start.position[2], to.position[2], eased),
    );
    const turn = deal ? MathUtils.smoothstep(progress, 0.48, 1) : eased;
    object.rotation.set(
      0,
      MathUtils.lerp(start.angle ?? 0, to.angle ?? 0, eased) +
        Math.sin(Math.PI * progress) * spin,
      MathUtils.lerp(start.flip ?? 0, to.flip ?? 0, turn),
      "YXZ",
    );
    object.scale.setScalar(
      MathUtils.lerp(start.scale ?? 1, to.scale ?? 1, eased),
    );
  }

  useLayoutEffect(() => place(elapsed.current));
  const landed = useRef(false);
  useFrame(({ camera }) => {
    if (from) place(elapsed.current);
    if (elapsed.current < delay + duration * 0.91) landed.current = false;
    else if (from && deal && !landed.current && group.current) {
      landed.current = true;
      spark(group.current, camera, 0.78);
    }
  });

  return (
    <group ref={group} userData={{ hitTarget }}>
      {children}
    </group>
  );
}
