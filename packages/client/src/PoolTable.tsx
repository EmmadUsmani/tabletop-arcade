import { RoundedBox } from "@react-three/drei";
import { poolTable } from "@tabletop-arcade/shared";
import { useEffect, useMemo } from "react";
import {
  BackSide,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
} from "three";
import { grain } from "./Light";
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

function walnut() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#913b23";
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = -16; i < 276; i++) {
    ctx.beginPath();
    for (let x = 0; x <= 1024; x += 4) {
      const angle = (x * Math.PI) / 512;
      const y =
        i + Math.sin(angle * 3 + i * 0.13) * 2 + Math.cos(angle + i * 0.06) * 6;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 5 === 0 ? "#f3aa5340" : "#2b0b243d";
    ctx.stroke();
  }
  grain(ctx, 14);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
function clothTexture() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(2, 1);
  const dye = ctx.createRadialGradient(480, 520, 0, 512, 512, 700);
  dye.addColorStop(0, "#116473");
  dye.addColorStop(0.68, "#073453");
  dye.addColorStop(1, "#031c31");
  ctx.fillStyle = dye;
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4; i++) {
    const g = ctx.createLinearGradient(0, 0, 0, i % 2 ? 30 : 60);
    g.addColorStop(0, "#081620c0");
    g.addColorStop(0.24, "#08162054");
    g.addColorStop(1, "#08162000");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 60);
    ctx.translate(1024, 0);
    ctx.rotate(Math.PI / 2);
  }
  grain(ctx, 23);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.repeat.set(1 / length, 1 / width);
  map.anisotropy = 8;
  return map;
}
export default function PoolTable({
  onDraw,
  showFloor = true,
}: {
  onDraw?: () => void;
  showFloor?: boolean;
}) {
  const wood = useMemo(walnut, []);
  useEffect(() => () => wood.dispose(), [wood]);
  const map = useMemo(clothTexture, []);
  useEffect(() => () => map.dispose(), [map]);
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
          <meshStandardMaterial map={map} roughness={0.98} />
        </mesh>
        <mesh position={[0, 0, -0.053]}>
          <extrudeGeometry args={[rail, railDepth]} />
          <meshStandardMaterial
            attach="material-0"
            map={wood}
            roughness={0.24}
          />
          <meshStandardMaterial
            attach="material-1"
            map={wood}
            color="#c2aca3"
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
          <meshStandardMaterial color="#0c4c60" roughness={0.86} />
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
