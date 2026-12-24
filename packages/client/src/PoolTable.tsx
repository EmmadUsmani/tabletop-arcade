import { RoundedBox } from "@react-three/drei";
import { poolTable } from "@tabletop-arcade/shared";
import { useEffect, useMemo } from "react";
import { BackSide, CanvasTexture, SRGBColorSpace, Vector2 } from "three";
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
            <meshStandardMaterial color="#cd4150" roughness={0.58} />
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

function silk() {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 768;
  const ink = canvas.getContext("2d");
  if (!ink) return;
  ink.translate(768, 384);
  const g = ink.createRadialGradient(0, 0, 60, 0, 0, 858);
  g.addColorStop(0, "#119887");
  g.addColorStop(0.78, "#007674");
  g.addColorStop(1, "#004c60");
  ink.fillStyle = g;
  ink.fillRect(-768, -384, 1536, 768);
  ink.strokeStyle = "#c7ffe226";
  ink.lineWidth = 2;
  for (let j = 0; j < 30; j++) {
    ink.rotate(Math.PI / 15);
    ink.beginPath();
    ink.ellipse(0, 108, 21, 46, 0, 0, Math.PI * 2);
    ink.stroke();
  }
  ink.strokeStyle = "#b0fee233";
  ink.lineWidth = 3;
  for (const r of [86, 163, 169]) {
    ink.beginPath();
    ink.arc(0, 0, r, 0, 2 * Math.PI);
    ink.stroke();
  }
  ink.fillStyle = "#b0fee22a";
  ink.font = "bold 96px sans-serif";
  ink.textAlign = "center";
  ink.beginPath();
  ink.ellipse(0, 21, 36, 25, 0, 0, 2 * Math.PI);
  ink.fill();
  for (const x of [-1.5, -0.5, 0.5, 1.5]) {
    ink.beginPath();
    ink.ellipse(
      x * 27,
      -40 + Math.abs(x) * 14,
      11,
      15,
      x * 0.28,
      0,
      2 * Math.PI,
    );
    ink.fill();
  }
  for (const s of [-1, 1]) {
    ink.strokeStyle = "#9effcb28";
    ink.lineWidth = 2;
    for (let j = 0; j < 5; j++) {
      ink.beginPath();
      ink.moveTo(-640, s * (353 - j * 5));
      ink.lineTo(-74, s * (353 - j * 5));
      ink.stroke();
      ink.beginPath();
      ink.moveTo(640, s * (353 - j * 5));
      ink.lineTo(74, s * (353 - j * 5));
      ink.stroke();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.repeat.set(1 / length, 1 / width);
  map.anisotropy = 4;
  return map;
}
export default function PoolTable({
  onDraw,
  showFloor = true,
}: {
  onDraw?: () => void;
  showFloor?: boolean;
}) {
  const map = useMemo(silk, []);
  useEffect(() => () => map?.dispose(), [map]);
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
          <meshStandardMaterial
            map={map}
            color={map ? "#ffffff" : "#078680"}
            roughness={0.98}
          />
        </mesh>
        <mesh position={[0, 0, -0.053]}>
          <extrudeGeometry args={[rail, railDepth]} />
          <meshStandardMaterial
            attach="material-0"
            color="#562349"
            roughness={0.48}
          />
          <meshStandardMaterial
            attach="material-1"
            color="#8c2453"
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0, 0, 0.0525]}>
          <shapeGeometry args={[trim, 16]} />
          <meshStandardMaterial
            color="#ffc653"
            metalness={0.27}
            roughness={0.44}
          />
        </mesh>
        <mesh position={[0, 0, 0.004]}>
          <extrudeGeometry args={[cushionFaces, cushionDepth]} />
          <meshStandardMaterial color="#075559" roughness={0.86} />
        </mesh>
        {poolPocketCaps.map(({ id, cap }) => (
          <mesh key={id} position={[0, 0, 0.051]}>
            <extrudeGeometry args={[cap, pocketCapDepth]} />
            <meshStandardMaterial
              color="#ffab35"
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
