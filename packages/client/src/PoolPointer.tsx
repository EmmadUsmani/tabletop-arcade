import { useThree } from "@react-three/fiber";
import {
  type PoolShot,
  type PoolVector,
  poolTable,
} from "@tabletop-arcade/shared";
import { useLayoutEffect, useRef } from "react";
import { MathUtils, Plane, Raycaster, Vector2, Vector3 } from "three";

const { ballRadius, length, width } = poolTable;
const dragThreshold = 5;

export type PoolControls =
  | {
      mode: "aim";
      survey: boolean;
      aim: number;
      onAim: (angle: number) => void;
      onPower: (power: number) => void;
      onTip: (tip: PoolVector) => void;
      onShoot: (power: number) => void;
      onStartPlacement?: () => void;
    }
  | {
      mode: "place";
      position: PoolVector;
      onPreview: (position: PoolVector) => void;
      onPlace: (position: PoolVector) => void;
    };

type Setup = { cue?: PoolVector; shot?: PoolShot; controls: PoolControls };
type Gesture = { id: number; start: Vector2 } & (
  | { kind: "aim"; angle: number }
  | { kind: "spin"; center: Vector2; radius: number; initial: PoolVector }
  | { kind: "cue"; backward: Vector2; initial: number }
  | { kind: "placement"; offset: PoolVector; initial: PoolVector }
);

export function cuePullback(power: number) {
  return 0.046 + power * 0.071;
}

export function cueSpinPoint(tip: PoolVector): [number, number, number] {
  const right = tip.x * ballRadius * 0.92;
  const rise = tip.y * ballRadius * 0.92;
  return [
    -Math.sqrt(ballRadius ** 2 - right ** 2 - rise ** 2),
    ballRadius + rise,
    right,
  ];
}

export function PoolPointer(setup: Setup) {
  const { camera, gl } = useThree();
  const latest = useRef(setup);
  useLayoutEffect(() => {
    latest.current = setup;
  });
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const meter = canvas
      .closest(".pool-screen")
      ?.querySelector<HTMLElement>(".pull-power");
    const raycaster = new Raycaster();
    const cloth = new Plane(new Vector3(0, 1, 0));
    const hit = new Vector3();
    let gesture: Gesture | undefined;

    function project(point: Vector3, rect: DOMRect) {
      point.project(camera);
      return new Vector2(
        rect.left + ((point.x + 1) * rect.width) / 2,
        rect.top + ((1 - point.y) * rect.height) / 2,
      );
    }

    function onCloth(event: PointerEvent, rect: DOMRect) {
      raycaster.setFromCamera(
        new Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((event.clientY - rect.top) / rect.height) * 2,
        ),
        camera,
      );
      return raycaster.ray.intersectPlane(cloth, hit);
    }

    function pick(event: PointerEvent): Gesture | undefined {
      const { controls, cue, shot } = latest.current;
      const rect = canvas.getBoundingClientRect();
      const start = new Vector2(event.clientX, event.clientY);
      const pointer = { id: event.pointerId, start };
      if (controls.mode === "place") {
        const point = onCloth(event, rect);
        if (
          !point ||
          point.x < 0 ||
          point.x > length ||
          -point.z < 0 ||
          -point.z > width
        )
          return;
        const initial = controls.position;
        const center = project(
          new Vector3(initial.x, ballRadius, -initial.y),
          rect,
        );
        const edge = project(
          new Vector3(initial.x + ballRadius, ballRadius, -initial.y),
          rect,
        );
        const onBall =
          start.distanceTo(center) <= Math.max(center.distanceTo(edge), 12);
        return {
          ...pointer,
          kind: "placement",
          initial,
          offset: onBall
            ? { x: initial.x - point.x, y: initial.y + point.z }
            : { x: 0, y: 0 },
        };
      }
      if (!cue || !shot) return;
      const { direction, tipOffset, power } = shot;
      const { x: cueX, y: cueY } = cue;
      if (controls.survey) {
        const plane = new Plane(new Vector3(0, 1, 0), -ballRadius);
        raycaster.setFromCamera(
          new Vector2(
            (2 * (start.x - rect.left)) / rect.width - 1,
            1 - (2 * (start.y - rect.top)) / rect.height,
          ),
          camera,
        );
        const point = raycaster.ray.intersectPlane(plane, hit);
        if (
          !point ||
          point.x < -0.14 ||
          point.x > length + 0.14 ||
          -point.z < -0.14 ||
          -point.z > width + 0.14
        )
          return;
        const origin = project(new Vector3(cueX, ballRadius, -cueY), rect);
        if (start.distanceTo(origin) < 10) return;
        controls.onAim(
          MathUtils.radToDeg(Math.atan2(-point.z - cueY, point.x - cueX)),
        );
        return {
          ...pointer,
          kind: "cue",
          backward: origin.sub(start).normalize(),
          initial: Math.round(power * 100),
        };
      }
      function local(x: number, y: number, right: number) {
        return new Vector3(
          cueX + x * direction.x + right * direction.y,
          y,
          -cueY - x * direction.y + right * direction.x,
        );
      }

      const center = project(local(-ballRadius, ballRadius, 0), rect);
      const radius = project(local(0, ballRadius, ballRadius), rect).distanceTo(
        center,
      );
      const tolerance = event.pointerType === "touch" ? 24 : 15;
      const dot = project(local(...cueSpinPoint(tipOffset)), rect);
      if (start.distanceTo(dot) <= Math.max(tolerance, radius * 0.22))
        return { ...pointer, kind: "spin", center, radius, initial: tipOffset };
      if (controls.onStartPlacement && start.distanceTo(center) <= radius) {
        return {
          ...pointer,
          kind: "placement",
          initial: cue,
          offset: { x: 0, y: 0 },
        };
      }

      const pullback = cuePullback(power);
      const height = ballRadius * (1 + tipOffset.y * 0.68);
      const right = tipOffset.x * ballRadius * 0.68;
      const tip = project(local(0.009 - pullback, height, right), rect);
      const handle = project(local(-0.3, height, right), rect);
      const backward = handle.sub(tip);
      const reach = backward.length();
      backward.normalize();
      const along = MathUtils.clamp(
        start.clone().sub(tip).dot(backward),
        0,
        reach,
      );
      if (start.distanceTo(tip.addScaledVector(backward, along)) <= tolerance)
        return {
          ...pointer,
          kind: "cue",
          backward,
          initial: Math.round(power * 100),
        };

      return { ...pointer, kind: "aim", angle: controls.aim };
    }

    function placeAt(event: PointerEvent, offset: PoolVector) {
      const point = onCloth(event, canvas.getBoundingClientRect());
      return (
        point && {
          x: MathUtils.clamp(point.x + offset.x, 0, length),
          y: MathUtils.clamp(-point.z + offset.y, 0, width),
        }
      );
    }

    function pull(
      event: PointerEvent,
      action: Extract<Gesture, { kind: "cue" }>,
    ) {
      const delta = new Vector2(event.clientX, event.clientY).sub(action.start);
      const distance = delta.dot(action.backward);
      const travel = canvas.clientWidth < canvas.clientHeight ? 62 : 110;
      return distance <= dragThreshold
        ? 0
        : MathUtils.clamp(
            Math.round((100 * (distance - dragThreshold)) / travel),
            1,
            100,
          );
    }

    function start(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0 || gesture) return;
      gesture = pick(event);
      if (!gesture) return;
      canvas.setPointerCapture(event.pointerId);
      if (gesture.kind !== "aim") canvas.style.cursor = "grabbing";
      const { controls } = latest.current;
      if (controls.mode === "aim" && gesture.kind === "cue") {
        controls.onPower(1);
      } else if (controls.mode === "aim" && gesture.kind === "placement") {
        controls.onStartPlacement?.();
      } else if (controls.mode === "place" && gesture.kind === "placement") {
        const next = placeAt(event, gesture.offset);
        if (next) controls.onPreview(next);
      }
    }

    function move(event: PointerEvent) {
      if (!gesture) {
        if (
          latest.current.controls.mode === "aim" &&
          latest.current.controls.survey
        ) {
          canvas.style.cursor = "crosshair";
          return;
        }
        const kind = pick(event)?.kind;
        canvas.style.cursor = kind && kind !== "aim" ? "grab" : "";
        return;
      }
      if (gesture.id !== event.pointerId) return;
      const { controls } = latest.current;
      if (controls.mode === "place") {
        if (gesture.kind !== "placement") return;
        const next = placeAt(event, gesture.offset);
        if (next) controls.onPreview(next);
        return;
      }
      switch (gesture.kind) {
        case "aim":
          controls.onAim(
            gesture.angle - (event.clientX - gesture.start.x) * 0.15,
          );
          break;
        case "spin": {
          const { center, radius } = gesture;
          const x = (event.clientX - center.x) / radius;
          const y = (center.y - event.clientY) / radius;
          const scale = 100 / Math.max(1, Math.hypot(x, y));
          controls.onTip({
            x: Math.trunc(x * scale),
            y: Math.trunc(y * scale),
          });
          break;
        }
        case "cue":
          if (meter) {
            meter.style.left = `${event.clientX}px`;
            meter.style.top = `${event.clientY}px`;
            meter.hidden = false;
            meter.dataset.pulling = "true";
          }
          controls.onPower(Math.max(1, pull(event, gesture)));
          break;
      }
    }

    function finish(event: PointerEvent) {
      if (!gesture || gesture.id !== event.pointerId) return;
      if (meter) delete meter.dataset.pulling;
      const action = gesture;
      gesture = undefined;
      canvas.style.cursor = "";
      const { controls } = latest.current;
      const released = event.type === "pointerup";
      if (controls.mode === "place" && action.kind === "placement") {
        if (!released) controls.onPreview(action.initial);
        else if (
          action.start.distanceTo(new Vector2(event.clientX, event.clientY)) >=
          dragThreshold
        ) {
          const next = placeAt(event, action.offset);
          if (next) {
            controls.onPreview(next);
            controls.onPlace(next);
          }
        }
      } else if (controls.mode === "aim" && action.kind === "cue") {
        const power = released ? pull(event, action) : 0;
        controls.onPower(power || action.initial);
        if (power) controls.onShoot(power);
      } else if (
        !released &&
        controls.mode === "aim" &&
        action.kind === "spin"
      ) {
        controls.onTip({
          x: Math.round(action.initial.x * 100),
          y: Math.round(action.initial.y * 100),
        });
      }
    }

    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);
    canvas.addEventListener("lostpointercapture", finish);
    return () => {
      if (meter) delete meter.dataset.pulling;
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", finish);
      canvas.removeEventListener("pointercancel", finish);
      canvas.removeEventListener("lostpointercapture", finish);
      if (gesture && canvas.hasPointerCapture(gesture.id))
        canvas.releasePointerCapture(gesture.id);
      canvas.style.cursor = "";
    };
  }, [camera, gl]);

  return null;
}
