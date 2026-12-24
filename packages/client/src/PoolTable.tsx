import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { wool } from "./Studio";

function walnut() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  if (!g) return;
  g.fillStyle = "#512a20";
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 1800; i++) {
    const y = Math.random() * 512;
    g.strokeStyle = i % 2 ? "#d383452e" : "#0d030639";
    g.lineWidth = 0.2 + Math.random() * 1.3;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(
      300,
      y + 8 * Math.sin(y / 12),
      550,
      y - 20 * Math.sin(y / 16),
      1024,
      y + Math.random() * 3,
    );
    g.stroke();
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.offset.set(0.06, 0.1);
  map.repeat.set(0.88 / length, 0.8 / width);
  map.anisotropy = 4;
  return map;
}
function clothMap() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext("2d");
  if (!g) return;
  g.scale(2, 1);
  const light = g.createRadialGradient(512, 480, 32, 512, 512, 710);
  light.addColorStop(0, "#26967c");
  light.addColorStop(0.65, "#106b59");
  light.addColorStop(1, "#08382e");
  g.fillStyle = light;
  g.fillRect(0, 0, 1024, 1024);
  g.shadowBlur = 32;
  g.shadowColor = "#001914";
  g.strokeStyle = "#042421";
  g.lineWidth = 6;
  g.strokeRect(0, 0, 1024, 1024);
  g.shadowBlur = 0;
  g.fillStyle = "#e2eed544";
  g.fillRect(256, 0, 0.65, 1024);
  wool(g);
  const t = new CanvasTexture(c);
  t.repeat.set(1 / length, 1 / width);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

import { RoundedBox } from "@react-three/drei";
import { poolTable } from "@tabletop-arcade/shared";
import { BackSide, Vector2 } from "three";
import {
  poolPocketCaps,
  poolRailWidth,
  poolTableShapes,
} from "./poolTableGeometry";

const { length, width, cushions, pockets } = poolTable;
const { cabinet, cloth, rail, trim, cushionFaces } = poolTableShapes;
const cabinetDepth = {
  depth: 0.133,
  steps: 1,
  bevelEnabled: false,
  curveSegments: 16,
};
const railDepth = {
  depth: 0.105,
  steps: 1,
  bevelEnabled: false,
  curveSegments: 16,
};
const cushionDepth = {
  depth: 0.042,
  steps: 1,
  bevelEnabled: true,
  bevelSize: 0.004,
  bevelThickness: 0.004,
  bevelSegments: 1,
};
const pocketCapDepth = {
  depth: 0.003,
  bevelEnabled: true,
  bevelSize: 0.0018,
  bevelThickness: 0.0018,
  bevelSegments: 2,
  curveSegments: 20,
};

const pocketLiners = pockets.map(({ captureRadius }) => [
  new Vector2(0, -0.106),
  new Vector2(captureRadius * 0.52, -0.106),
  new Vector2(captureRadius * 0.82, -0.064),
  new Vector2(captureRadius, -0.014),
  new Vector2(captureRadius, 0.001),
]);

function CabinetBase() {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} position={[length / 2 + side * 0.78, 0, -width / 2]}>
          <RoundedBox
            position={[0, -0.408, 0]}
            args={[0.27, 0.57, 0.76]}
            radius={0.036}
          >
            <meshStandardMaterial color="#45291f" roughness={0.59} />
          </RoundedBox>
          <RoundedBox
            position={[0, -0.697, 0]}
            args={[0.39, 0.068, 0.95]}
            radius={0.021}
          >
            <meshStandardMaterial color="#261d19" roughness={0.54} />
          </RoundedBox>
        </group>
      ))}
      {[0.021 - poolRailWidth, width + poolRailWidth - 0.021].map((z) => (
        <group key={z} position={[length / 2, -0.104, -z]}>
          <RoundedBox args={[length - 0.18, 0.14, 0.045]} radius={0.018}>
            <meshStandardMaterial color="#503124" roughness={0.58} />
          </RoundedBox>
          <mesh position={[0, -0.041, 0]}>
            <boxGeometry args={[length - 0.26, 0.007, 0.048]} />
            <meshStandardMaterial
              color="#a7753f"
              metalness={0.36}
              roughness={0.46}
            />
          </mesh>
        </group>
      ))}
    </>
  );
}

export default function PoolTable({
  onDraw,
  showFloor = false,
}: {
  onDraw?: () => void;
  showFloor?: boolean;
}) {
  const felt = useMemo(clothMap, []);
  const wood = useMemo(walnut, []);
  useEffect(() => () => wood?.dispose(), [wood]);
  useEffect(() => () => felt?.dispose(), [felt]);
  return (
    <>
      {showFloor && (
        <mesh position={[length / 2, -0.76, -width / 2]}>
          <boxGeometry args={[24, 0.06, 24]} />
          <meshStandardMaterial color="#312b23" roughness={0.94} />
        </mesh>
      )}
      <CabinetBase />
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh position={[0, 0, -0.134]}>
          <extrudeGeometry args={[cabinet, cabinetDepth]} />
          <meshStandardMaterial
            attach="material-0"
            color="#433329"
            roughness={0.86}
          />
          <meshStandardMaterial
            attach="material-1"
            color="#492b20"
            roughness={0.62}
          />
        </mesh>
        <mesh onAfterRender={onDraw}>
          <shapeGeometry args={[cloth, 16]} />
          <meshStandardMaterial map={felt} roughness={0.98} />
        </mesh>
        <mesh position={[0, 0, -0.053]}>
          <extrudeGeometry args={[rail, railDepth]} />
          <meshStandardMaterial
            attach="material-0"
            map={wood}
            envMapIntensity={2.4}
            roughness={0.22}
          />
          <meshStandardMaterial
            attach="material-1"
            color="#321c16"
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0, 0, 0.0525]}>
          <shapeGeometry args={[trim, 16]} />
          <meshStandardMaterial
            color="#bc8959"
            metalness={0.27}
            roughness={0.44}
          />
        </mesh>
        <mesh position={[0, 0, 0.004]}>
          <extrudeGeometry args={[cushionFaces, cushionDepth]} />
          <meshStandardMaterial color="#104537" roughness={0.86} />
        </mesh>
        {poolPocketCaps.map(({ id, cap }) => (
          <mesh key={id} position={[0, 0, 0.051]}>
            <extrudeGeometry args={[cap, pocketCapDepth]} />
            <meshStandardMaterial
              color="#ad7d52"
              metalness={0.45}
              roughness={0.34}
            />
          </mesh>
        ))}
        {cushions.flatMap(({ start, end, inward }) =>
          [0.25, 0.5, 0.75].map((mark) => (
            <mesh
              key={`${start.x},${start.y},${mark}`}
              position={[
                start.x + (end.x - start.x) * mark - inward.x * 0.085,
                start.y + (end.y - start.y) * mark - inward.y * 0.085,
                0.053,
              ]}
              rotation={[0, 0, Math.PI / 4]}
            >
              <planeGeometry args={[0.012, 0.012]} />
              <meshBasicMaterial color="#ead8ac" />
            </mesh>
          )),
        )}
      </group>
      <mesh position={[length / 4, 0.0005, -width / 2]}>
        <boxGeometry args={[0.0015, 0.001, width]} />
        <meshBasicMaterial color="#a5c3a7" transparent opacity={0.28} />
      </mesh>
      {[length / 4, (3 * length) / 4].map((x) => (
        <mesh
          key={x}
          position={[x, 0.0012, -width / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <circleGeometry args={[0.0065, 12]} />
          <meshBasicMaterial color="#b8c7a5" />
        </mesh>
      ))}
      {pockets.map(({ id, center, captureRadius }, index) => (
        <group key={id} position={[center.x, 0, -center.y]}>
          <mesh>
            <latheGeometry args={[pocketLiners[index], 64]} />
            <meshStandardMaterial
              side={BackSide}
              color="#161411"
              roughness={0.98}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
            <ringGeometry args={[captureRadius, captureRadius + 0.008, 64]} />
            <meshStandardMaterial color="#514136" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </>
  );
}
