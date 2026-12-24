import { RoundedBox } from "@react-three/drei";
import { poolTable } from "@tabletop-arcade/shared";
import { useEffect, useMemo } from "react";
import {
  BackSide,
  CanvasTexture,
  LatheGeometry,
  SRGBColorSpace,
  Vector2,
} from "three";
import { vinyl } from "./design/Pawn";
import { SoftShadow } from "./design/World";
import { poolPocketCaps, poolTableShapes } from "./poolTableGeometry";

const { length, width, cushions, pockets, ballRadius } = poolTable;
const { cabinet, cloth, rail, cushionFaces } = poolTableShapes;
export const poolFloor = -0.75;

const colors = {
  cloth: "#12b3a2",
  clothLight: "#1cc4b1",
  clothLine: "#6fe3d3",
  cushion: "#0f9c8e",
  rail: "#fffaf4",
  body: "#ff5d47",
  pocket: "#1f1140",
};

const cabinetDepth = {
  depth: 0.15,
  steps: 1,
  bevelEnabled: true,
  bevelSize: 0.012,
  bevelOffset: -0.012,
  bevelThickness: 0.012,
  bevelSegments: 3,
  curveSegments: 20,
};
const railDepth = {
  depth: 0.085,
  steps: 1,
  bevelEnabled: true,
  bevelSize: 0.011,
  bevelOffset: -0.011,
  bevelThickness: 0.011,
  bevelSegments: 4,
  curveSegments: 20,
};
const cushionDepth = {
  depth: 0.034,
  steps: 1,
  bevelEnabled: true,
  bevelSize: 0.006,
  bevelThickness: 0.007,
  bevelSegments: 3,
};
const pocketCapDepth = {
  depth: 0.008,
  bevelEnabled: true,
  bevelSize: 0.004,
  bevelThickness: 0.004,
  bevelSegments: 3,
  curveSegments: 24,
};

const pocketLiners = pockets.map(({ captureRadius }) => [
  new Vector2(0, -0.13),
  new Vector2(captureRadius * 0.62, -0.13),
  new Vector2(captureRadius * 0.9, -0.07),
  new Vector2(captureRadius, -0.014),
  new Vector2(captureRadius, 0.001),
]);

const leg = new LatheGeometry(
  [
    [0.075, 0],
    [0.082, -0.1],
    [0.07, -0.34],
    [0.075, -0.46],
    [0.115, -0.52],
    [0.12, -0.56],
    [0.105, -0.578],
    [0, -0.578],
  ]
    .map(([x = 0, y = 0]) => new Vector2(x, y))
    .reverse(),
  36,
);

/** The cloth carries its own light: brighter in the middle, shaded by rails. */
function drawCloth() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const unit = canvas.width / length;
  const tall = canvas.height / width;
  pen.fillStyle = colors.cloth;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const pool = pen.createRadialGradient(1024, 512, 80, 1024, 512, 1180);
  pool.addColorStop(0, "rgba(64,224,200,0.62)");
  pool.addColorStop(0.55, "rgba(40,205,185,0.2)");
  pool.addColorStop(1, "rgba(3,104,104,0.38)");
  pen.fillStyle = pool;
  pen.fillRect(0, 0, canvas.width, canvas.height);

  // Fine nap. It keeps the first-person view from turning into a flat shape.
  const nap = document.createElement("canvas");
  nap.width = 256;
  nap.height = 256;
  const thread = nap.getContext("2d");
  if (thread) {
    const image = thread.createImageData(256, 256);
    let seed = 7;
    for (let index = 0; index < image.data.length; index += 4) {
      seed = (seed * 16807) % 2147483647;
      const light = seed % 2 === 0;
      image.data[index] = light ? 190 : 0;
      image.data[index + 1] = light ? 255 : 60;
      image.data[index + 2] = light ? 240 : 66;
      image.data[index + 3] = (seed >> 6) % 26;
    }
    thread.putImageData(image, 0, 0);
    const pattern = pen.createPattern(nap, "repeat");
    if (pattern) {
      pen.fillStyle = pattern;
      pen.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  pen.strokeStyle = colors.clothLine;
  pen.fillStyle = colors.clothLine;
  pen.globalAlpha = 0.75;
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo((length / 4) * unit, 0);
  pen.lineTo((length / 4) * unit, canvas.height);
  pen.stroke();
  // The rack's place, printed as a soft outline.
  const foot = (3 * length * unit) / 4;
  const middle = canvas.height / 2;
  const reach = ballRadius * 10.6 * unit;
  const half = ballRadius * 6.4 * tall;
  pen.globalAlpha = 0.4;
  pen.lineJoin = "round";
  pen.lineWidth = 9;
  pen.beginPath();
  pen.moveTo(foot - ballRadius * 2.6 * unit, middle);
  pen.lineTo(foot + reach - ballRadius * 1.4 * unit, middle - half);
  pen.lineTo(foot + reach - ballRadius * 1.4 * unit, middle + half);
  pen.closePath();
  pen.stroke();
  pen.globalAlpha = 0.9;
  for (const x of [length / 4, (3 * length) / 4]) {
    pen.beginPath();
    pen.ellipse(x * unit, middle, 9, (9 * tall) / unit, 0, 0, 2 * Math.PI);
    pen.fill();
  }
  pen.globalAlpha = 1;

  const edge = 46;
  for (const [x0, y0, x1, y1] of [
    [0, 0, edge, 0],
    [2048, 0, 2048 - edge, 0],
    [0, 0, 0, edge],
    [0, 1024, 0, 1024 - edge],
  ] as const) {
    const shade = pen.createLinearGradient(x0, y0, x1, y1);
    shade.addColorStop(0, "rgba(0,58,64,0.6)");
    shade.addColorStop(0.4, "rgba(0,58,64,0.24)");
    shade.addColorStop(1, "rgba(0,58,64,0)");
    pen.fillStyle = shade;
    pen.fillRect(0, 0, 2048, 1024);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 16;
  // Shape geometry uses table meters as texture coordinates.
  map.repeat.set(1 / length, 1 / width);
  return map;
}

export function PoolLight() {
  return (
    <>
      <hemisphereLight args={["#ffffff", "#fff0cc", 0.95]} />
      <directionalLight
        color="#fffaf5"
        intensity={1.9}
        position={[0.8, 3.5, 1.35]}
      />
    </>
  );
}

export default function PoolTable({ onDraw }: { onDraw?: () => void }) {
  const map = useMemo(drawCloth, []);
  useEffect(() => () => map?.dispose(), [map]);
  const railFront = vinyl(colors.rail, 0.24);
  const bodySkin = vinyl(colors.body, 0.36);
  const cushionSkin = vinyl(colors.cushion, 0.9);
  return (
    <>
      <SoftShadow
        position={[length / 2 + 0.05, poolFloor + 0.008, -width / 2 + 0.05]}
        size={[length * 1.62, width * 2.1]}
        color="#a55300"
        opacity={0.62}
      />
      {[0.3, length - 0.3].flatMap((x) =>
        [0.12, width - 0.12].map((y) => (
          <mesh
            key={`${x}:${y}`}
            geometry={leg}
            material={railFront}
            position={[x, -0.17, -y]}
          />
        )),
      )}
      <RoundedBox
        position={[length / 2, -0.2, -width / 2]}
        args={[length - 0.06, 0.12, width - 0.06]}
        radius={0.05}
        material={vinyl("#e0402f", 0.5)}
      />
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh position={[0, 0, -0.166]} material={bodySkin}>
          <extrudeGeometry args={[cabinet, cabinetDepth]} />
        </mesh>
        {/* Cloth wraps under the cushions, so no body color shows at the seam. */}
        <mesh position={[0, 0, -0.0015]} material={cushionSkin}>
          <shapeGeometry args={[cabinet, 24]} />
        </mesh>
        <mesh onAfterRender={onDraw}>
          <shapeGeometry args={[cloth, 24]} />
          <meshStandardMaterial
            map={map}
            color={map ? "#ffffff" : colors.cloth}
            roughness={0.95}
            envMapIntensity={0.45}
          />
        </mesh>
        <mesh position={[0, 0, -0.044]} material={railFront}>
          <extrudeGeometry args={[rail, railDepth]} />
        </mesh>
        <mesh position={[0, 0, 0.008]} material={cushionSkin}>
          <extrudeGeometry args={[cushionFaces, cushionDepth]} />
        </mesh>
        {poolPocketCaps.map(({ id, cap }) => (
          <mesh key={id} position={[0, 0, 0.05]} material={bodySkin}>
            <extrudeGeometry args={[cap, pocketCapDepth]} />
          </mesh>
        ))}
        {cushions.flatMap(({ start, end, inward }) =>
          [0.25, 0.5, 0.75].map((mark) => (
            <mesh
              key={`${start.x},${start.y},${mark}`}
              position={[
                start.x + (end.x - start.x) * mark - inward.x * 0.1,
                start.y + (end.y - start.y) * mark - inward.y * 0.1,
                0.0526,
              ]}
              material={vinyl(colors.pocket, 0.4)}
            >
              <circleGeometry args={[0.0075, 20]} />
            </mesh>
          )),
        )}
      </group>
      {pockets.map(({ id, center, captureRadius }, index) => (
        <group key={id} position={[center.x, 0, -center.y]}>
          <mesh>
            <latheGeometry args={[pocketLiners[index], 48]} />
            <meshStandardMaterial
              side={BackSide}
              color={colors.pocket}
              roughness={0.9}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0012, 0]}>
            <ringGeometry
              args={[captureRadius - 0.001, captureRadius + 0.007, 48]}
            />
            <meshStandardMaterial color={colors.cushion} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </>
  );
}
