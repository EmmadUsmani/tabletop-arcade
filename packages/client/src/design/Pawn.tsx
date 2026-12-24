import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import {
  ConeGeometry,
  CylinderGeometry,
  type Group,
  LatheGeometry,
  MathUtils,
  MeshStandardMaterial,
  SphereGeometry,
  SplineCurve,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import { ink } from "./palette";
import { SoftShadow } from "./World";

export type Mood = "idle" | "think" | "happy" | "sad";

// One pawn is a unit tall. Every piece in the arcade shares these meshes.
const profile = [
  [0, 0],
  [0.32, 0],
  [0.35, 0.004],
  [0.375, 0.02],
  [0.39, 0.065],
  [0.375, 0.11],
  [0.33, 0.135],
  [0.29, 0.155],
  [0.235, 0.23],
  [0.18, 0.35],
  [0.145, 0.47],
  [0.135, 0.545],
  [0.2, 0.56],
  [0.222, 0.585],
  [0.2, 0.612],
  [0.12, 0.63],
].map(([x = 0, y = 0]) => new Vector2(x, y));
const body = new LatheGeometry(
  new SplineCurve(profile.slice(1)).getPoints(64),
  48,
);
const head = new SphereGeometry(0.262, 36, 26);
const eye = new SphereGeometry(1, 18, 14);
const smile = new TorusGeometry(0.042, 0.0135, 8, 18, Math.PI);
const eyeMaterial = new MeshStandardMaterial({ color: ink, roughness: 0.18 });
const glintMaterial = new MeshStandardMaterial({
  color: "#ffffff",
  emissive: "#ffffff",
  emissiveIntensity: 0.5,
});
const cone = new ConeGeometry(0.135, 0.27, 28);
const ball = new SphereGeometry(0.052, 18, 14);
const cap = new SphereGeometry(0.274, 30, 14, 0, 2 * Math.PI, 0, 1.05);
const brim = new CylinderGeometry(0.17, 0.17, 0.024, 26, 1, false, -0.9, 1.8);
const band = new TorusGeometry(0.272, 0.026, 10, 34, Math.PI);
const cup = new CylinderGeometry(0.085, 0.085, 0.07, 22);
const ringBand = new TorusGeometry(0.262, 0.034, 10, 36);
const drum = new CylinderGeometry(0.165, 0.165, 0.18, 30);
const disc = new CylinderGeometry(0.27, 0.27, 0.024, 34);

const materials = new Map<string, MeshStandardMaterial>();
export function vinyl(color: string, roughness = 0.38) {
  const key = `${color}:${roughness}`;
  let material = materials.get(key);
  if (!material) {
    material = new MeshStandardMaterial({ color, roughness });
    materials.set(key, material);
  }
  return material;
}

export type Hat =
  | "party"
  | "cap"
  | "phones"
  | "bobble"
  | "band"
  | "bow"
  | "top"
  | "dealer"
  | "none";
export const hats: readonly Hat[] = [
  "cap",
  "party",
  "phones",
  "bobble",
  "bow",
  "band",
  "top",
];

function HatModel({ hat, color }: { hat: Hat; color: string }) {
  const trim = vinyl(color);
  switch (hat) {
    case "party":
      return (
        <group position={[0, 0.345, 0]} rotation={[0, 0, -0.2]}>
          <mesh geometry={cone} material={trim} castShadow />
          <mesh
            geometry={ball}
            material={vinyl("#ffffff")}
            position={[0, 0.14, 0]}
          />
        </group>
      );
    case "cap":
      return (
        <group rotation={[-0.12, 0.35, 0]}>
          <mesh geometry={cap} material={trim} castShadow />
          <mesh
            geometry={brim}
            material={trim}
            position={[0, 0.118, 0.155]}
            rotation={[0.16, 0, 0]}
            scale={[1.2, 1, 1.02]}
          />
          <mesh geometry={ball} material={trim} position={[0, 0.28, 0]} />
        </group>
      );
    case "phones":
      return (
        <group rotation={[-0.1, 0, 0]}>
          <mesh geometry={band} material={trim} />
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              geometry={cup}
              material={trim}
              position={[side * 0.27, -0.01, 0]}
              rotation={[0, 0, Math.PI / 2]}
            />
          ))}
        </group>
      );
    case "bobble":
      return (
        <group rotation={[-0.16, 0, 0.08]}>
          <mesh geometry={cap} material={trim} castShadow />
          <mesh
            geometry={ringBand}
            material={vinyl("#ffffff")}
            position={[0, 0.135, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={0.92}
          />
          <mesh
            geometry={ball}
            material={vinyl("#ffffff")}
            position={[0, 0.31, 0]}
            scale={1.35}
          />
        </group>
      );
    case "bow":
      return (
        <group position={[0.1, 0.25, 0.04]} rotation={[0.2, 0, -0.35]}>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              geometry={cone}
              material={trim}
              position={[side * 0.085, 0.02, 0]}
              rotation={[0, 0, (side * Math.PI) / 2]}
              scale={[0.72, 0.62, 0.5]}
              castShadow
            />
          ))}
          <mesh geometry={ball} material={trim} position={[0, 0.02, 0.01]} />
        </group>
      );
    case "band":
      return (
        <mesh
          geometry={ringBand}
          material={trim}
          position={[0, 0.095, 0]}
          rotation={[Math.PI / 2 + 0.12, 0, 0]}
          scale={[0.965, 0.965, 1.5]}
        />
      );
    case "top":
      return (
        <group position={[0, 0.235, 0]} rotation={[-0.08, 0, 0.14]}>
          <mesh geometry={disc} material={trim} castShadow />
          <mesh
            geometry={drum}
            material={trim}
            position={[0, 0.095, 0]}
            castShadow
          />
        </group>
      );
    case "dealer":
      return (
        <group rotation={[0.1, 0, 0]}>
          <mesh
            geometry={ringBand}
            material={trim}
            position={[0, 0.145, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[0.88, 0.88, 1.1]}
          />
          <mesh
            geometry={brim}
            material={trim}
            position={[0, 0.15, 0.17]}
            rotation={[-0.22, 0, 0]}
            scale={[1.45, 1, 1.2]}
          />
        </group>
      );
    default:
      return null;
  }
}

/** Keeps a demand-rendered scene breathing at a modest rate. */
export function useLife(active: boolean, perSecond = 30) {
  const invalidate = useThree(({ invalidate }) => invalidate);
  useEffect(() => {
    if (
      !active ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = window.setInterval(() => {
      if (!document.hidden) invalidate();
    }, 1000 / perSecond);
    return () => window.clearInterval(timer);
  }, [active, invalidate, perSecond]);
}

/** A player. The same piece sits at every table. */
export function Pawn({
  color,
  hat = "none",
  hatColor = "#ffffff",
  mood = "idle",
  position,
  facing = 0,
  scale = 1,
  gaze,
  phase = 0,
  shadow = "#4a0d2e",
}: {
  color: string;
  hat?: Hat;
  hatColor?: string;
  mood?: Mood;
  position?: [number, number, number];
  facing?: number;
  scale?: number;
  /** World-space point the piece watches. */
  gaze?: RefObject<Vector3>;
  phase?: number;
  shadow?: string;
}) {
  const root = useRef<Group>(null);
  const figure = useRef<Group>(null);
  const face = useRef<Group>(null);
  const open = useRef<Group>(null);
  const shut = useRef<Group>(null);
  const [still] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const changedAt = useRef(0);
  const born = useRef(0);
  const lastMood = useRef(mood);
  const local = useMemo(() => new Vector3(), []);
  const skin = vinyl(color, 0.32);

  useFrame((_, delta) => {
    const now = performance.now() / 1000;
    if (lastMood.current !== mood) {
      lastMood.current = mood;
      changedAt.current = now;
    }
    const group = figure.current;
    const looks = face.current;
    if (!group || !looks || !root.current) return;
    const step = Math.min(delta, 0.05);
    const time = still ? 0 : now + phase * 1.7;
    let hop = 0;
    let squash = 0.012 * Math.sin(time * 2.3);
    let tip = 0;
    let nod = 0;
    if (mood === "happy" && !still) {
      const beat = ((now - changedAt.current) * 2.5) % 1;
      hop = 0.24 * 4 * beat * (1 - beat);
      squash = 0.17 * (Math.cos(beat * 2 * Math.PI) - 0.15);
      tip = 0.13 * Math.sin((now - changedAt.current) * 2.5 * Math.PI);
    } else if (mood === "sad") {
      squash = 0.1;
      nod = 0.2;
    } else if (mood === "think") {
      tip = 0.1 * Math.sin(time * 1.6);
      nod = -0.06;
    }
    // New arrivals drop in with a bounce.
    born.current ||= now + phase * 0.05;
    const age = now - born.current;
    let grown = 1;
    if (!still && age < 0.9) {
      grown =
        age <= 0
          ? 0.001
          : 1 - Math.exp(-7 * age) * Math.cos(age * 15) * (1 - age / 0.9);
      squash -= 0.2 * Math.exp(-6 * Math.max(0, age)) * Math.sin(age * 17);
    }
    group.position.y = hop;
    group.scale.set(
      (1 + squash * 0.55) * grown,
      (1 - squash) * grown,
      (1 + squash * 0.55) * grown,
    );
    group.rotation.z = MathUtils.damp(group.rotation.z, tip, 12, step);
    let yaw = still ? 0 : 0.1 * Math.sin(time * 0.6);
    let pitch = nod;
    if (gaze?.current) {
      local.copy(gaze.current);
      root.current.worldToLocal(local);
      yaw = MathUtils.clamp(Math.atan2(local.x, local.z), -1.1, 1.1);
      const flat = Math.hypot(local.x, local.z);
      pitch += MathUtils.clamp(
        Math.atan2(0.85 - local.y, Math.max(0.3, flat)) * 0.55,
        -0.25,
        0.3,
      );
    }
    // A visor would hide the dealer's eyes, so the dealer keeps their chin up.
    pitch = Math.min(pitch, hat === "dealer" ? 0.02 : 0.42);
    looks.rotation.y = MathUtils.damp(looks.rotation.y, yaw, 8, step);
    looks.rotation.x = MathUtils.damp(looks.rotation.x, pitch, 8, step);
    if (open.current && shut.current) {
      const joyful = mood === "happy";
      open.current.visible = !joyful;
      shut.current.visible = joyful;
      const wink = still ? 1 : (time * 0.31 + phase * 0.37) % 1;
      const lid = wink < 0.026 ? 0.12 : mood === "sad" ? 0.62 : 1;
      open.current.scale.y = lid;
    }
  });

  return (
    <group
      ref={root}
      position={position}
      rotation={[0, facing, 0]}
      scale={scale}
    >
      <SoftShadow
        position={[0, 0.006, 0]}
        size={[1.25, 1.25]}
        color={shadow}
        opacity={0.5}
      />
      <group ref={figure}>
        <mesh geometry={body} material={skin} castShadow />
        <group position={[0, 0.83, 0]}>
          <group ref={face} rotation={[0, 0, 0, "YXZ"]}>
            <mesh geometry={head} material={skin} castShadow />
            <group ref={open} position={[0, 0.005, 0]}>
              {[-1, 1].map((side) => (
                <group key={side} position={[side * 0.094, 0, 0.237]}>
                  <mesh
                    geometry={eye}
                    material={eyeMaterial}
                    scale={[0.036, 0.058, 0.022]}
                  />
                  <mesh
                    geometry={eye}
                    material={glintMaterial}
                    position={[0.011, 0.024, 0.017]}
                    scale={0.0115}
                  />
                </group>
              ))}
            </group>
            <group ref={shut} visible={false}>
              {[-1, 1].map((side) => (
                <mesh
                  key={side}
                  geometry={smile}
                  material={eyeMaterial}
                  position={[side * 0.094, -0.01, 0.243]}
                  rotation={[0, side * 0.32, 0]}
                />
              ))}
            </group>
            <HatModel hat={hat} color={hatColor} />
          </group>
        </group>
      </group>
    </group>
  );
}
