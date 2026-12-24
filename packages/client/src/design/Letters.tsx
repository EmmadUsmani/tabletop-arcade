import { RoundedBox } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Group } from "three";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { Font, type FontData } from "three/addons/loaders/FontLoader.js";
import letters from "./letters.json";
import { SoftShadow } from "./World";

const font = new Font(letters as unknown as FontData);
const advances = letters.glyphs as Record<string, { ha: number }>;

/** The game's name as a row of big moulded letters that hop into place. */
export function Letters({
  text,
  position,
  size,
  face = "#ffffff",
  side,
  shadow,
  bend = 0,
  step,
}: {
  text: string;
  position: [number, number, number];
  size: number;
  face?: string;
  side: string;
  shadow: string;
  bend?: number;
  /** Color of the riser the letters stand on. */
  step: string;
}) {
  const invalidate = useThree(({ invalidate }) => invalidate);
  const [still] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const groups = useRef<(Group | null)[]>([]);
  const clock = useRef(still ? 10 : 0);
  const glyphs = useMemo(() => {
    let cursor = 0;
    const placed = Array.from(text, (letter, index) => {
      const advance = ((advances[letter]?.ha ?? 500) / 1000) * size;
      const x = cursor + advance / 2;
      cursor += advance + size * 0.035;
      if (letter === " ") return { letter, index, x, geometry: undefined };
      const geometry = new TextGeometry(letter, {
        font,
        size,
        depth: size * 0.3,
        curveSegments: 7,
        bevelEnabled: true,
        bevelSize: size * 0.022,
        bevelThickness: size * 0.03,
        bevelSegments: 3,
      });
      geometry.center();
      geometry.computeBoundingBox();
      const lift = -(geometry.boundingBox?.min.y ?? 0);
      geometry.translate(0, lift, 0);
      return { letter, index, x, geometry };
    });
    return Object.assign(
      placed.map((glyph) => ({ ...glyph, x: glyph.x - cursor / 2 })),
      { span: cursor },
    );
  }, [size, text]);
  useEffect(
    () => () => {
      for (const { geometry } of glyphs) geometry?.dispose();
    },
    [glyphs],
  );

  useFrame((_, delta) => {
    if (clock.current > 3) return;
    clock.current += Math.min(delta, 0.04);
    for (const { index } of glyphs) {
      const group = groups.current[index];
      if (!group) continue;
      const time = clock.current - 0.05 - index * 0.055;
      const drop = Math.min(1, Math.max(0, time / 0.34));
      const after = Math.max(0, time - 0.34);
      const ring = Math.exp(-7 * after) * Math.cos(after * 21);
      group.visible = time > 0;
      group.position.y = (1 - drop * drop) * size * 3.2;
      const squash = drop < 1 ? -0.12 * drop : 0.2 * ring;
      group.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
    }
    invalidate();
  });

  return (
    <group position={position}>
      <SoftShadow
        position={[0.3, -size * 0.4 + 0.02, 0.6]}
        size={[glyphs.span * 1.2, size * 2.2]}
        color={shadow}
        opacity={0.45}
      />
      <RoundedBox
        args={[glyphs.span + size * 0.7, size * 0.4, size * 1.05]}
        radius={size * 0.09}
        smoothness={5}
        position={[0, -size * 0.2, 0]}
      >
        <meshStandardMaterial color={step} roughness={0.55} />
      </RoundedBox>
      {glyphs.map(({ letter, index, x, geometry }) =>
        geometry ? (
          <group
            key={`${letter}-${x}`}
            position={[x, 0, -bend * x * x]}
            rotation={[0, -2 * bend * -x, 0]}
          >
            <SoftShadow
              position={[0.1 * size, 0.012, 0.1 * size]}
              size={[size * 1.15, size * 0.95]}
              color={shadow}
              opacity={0.5}
            />
            <group
              ref={(group) => {
                groups.current[index] = group;
              }}
              visible={still}
              rotation={[0, 0, (index % 2 ? -1 : 1) * 0.022]}
            >
              <mesh geometry={geometry} castShadow>
                <meshStandardMaterial
                  attach="material-0"
                  color={face}
                  emissive={face}
                  emissiveIntensity={0.2}
                  roughness={0.5}
                />
                <meshStandardMaterial
                  attach="material-1"
                  color={side}
                  roughness={0.55}
                />
              </mesh>
            </group>
          </group>
        ) : null,
      )}
    </group>
  );
}
