import { RoundedBox } from "@react-three/drei";
import { airHockeyTable } from "@tabletop-arcade/shared";
import { type Ref, useEffect, useMemo } from "react";
import {
  CanvasTexture,
  LatheGeometry,
  type MeshStandardMaterial,
  SRGBColorSpace,
  Vector2,
} from "three";
import {
  airHockeyGoalDepth,
  airHockeyRailWidth as railWidth,
} from "./airHockeyCamera";
import { vinyl } from "./design/Pawn";
import { seatPair } from "./design/palette";
import { SoftShadow } from "./design/World";

const { width, length, goalWidth } = airHockeyTable;
const halfWidth = width / 2;
const halfLength = length / 2;
export const seatColors = seatPair;
export const airHockeyFloor = -0.646;

const rink = {
  ice: "#fdfbff",
  home: ["#ffe0d8", "#d2f5ef"],
  line: "#8468ff",
  hole: "#cfc4ee",
  rail: "#ffd23f",
  body: "#ffffff",
} as const;

function createIce() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1750;
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const unit = canvas.width / width;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  pen.fillStyle = rink.ice;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  // Each half leans toward its player's color. Seat 0 is at the bottom.
  for (const seat of [0, 1] as const) {
    const end = seat === 0 ? canvas.height : 0;
    const wash = pen.createLinearGradient(0, cy, 0, end);
    wash.addColorStop(0, rink.ice);
    wash.addColorStop(1, rink.home[seat]);
    pen.fillStyle = wash;
    pen.fillRect(0, seat === 0 ? cy : 0, canvas.width, cy);
    pen.fillStyle = seatColors[seat];
    pen.beginPath();
    pen.arc(cx, end, goalWidth * 0.62 * unit, 0, 2 * Math.PI);
    pen.fill();
    pen.fillStyle = seat === 0 ? "#ff8a72" : "#3fd0c1";
    pen.beginPath();
    pen.arc(cx, end, goalWidth * 0.5 * unit, 0, 2 * Math.PI);
    pen.fill();
  }
  pen.fillStyle = rink.line;
  pen.fillRect(0, cy - 9, canvas.width, 18);
  pen.beginPath();
  pen.arc(cx, cy, 0.185 * unit, 0, 2 * Math.PI);
  pen.fill();
  pen.fillStyle = rink.ice;
  pen.beginPath();
  pen.arc(cx, cy, 0.158 * unit, 0, 2 * Math.PI);
  pen.fill();
  // A five-block burst at center ice.
  pen.fillStyle = rink.line;
  for (let index = 0; index < 8; index++) {
    pen.save();
    pen.translate(cx, cy);
    pen.rotate((index * Math.PI) / 4);
    pen.beginPath();
    pen.roundRect(-7, -0.125 * unit, 14, 0.05 * unit, 7);
    pen.fill();
    pen.restore();
  }
  pen.fillStyle = rink.hole;
  pen.globalAlpha = 0.75;
  for (let row = 25; row < canvas.height; row += 50)
    for (let column = 37; column < canvas.width; column += 50) {
      pen.beginPath();
      pen.arc(column, row, 3.4, 0, 2 * Math.PI);
      pen.fill();
    }
  pen.globalAlpha = 1;
  for (const [x0, y0, x1, y1] of [
    [0, 0, 40, 0],
    [1024, 0, 984, 0],
    [0, 0, 0, 40],
    [0, 1750, 0, 1710],
  ] as const) {
    const shade = pen.createLinearGradient(x0, y0, x1, y1);
    shade.addColorStop(0, "rgba(76,52,170,0.5)");
    shade.addColorStop(1, "rgba(76,52,170,0)");
    pen.fillStyle = shade;
    pen.fillRect(0, 0, canvas.width, canvas.height);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

const leg = new LatheGeometry(
  [
    [0.07, 0],
    [0.075, -0.1],
    [0.062, -0.28],
    [0.07, -0.36],
    [0.1, -0.4],
    [0.105, -0.43],
    [0.09, -0.446],
    [0, -0.446],
  ]
    .map(([x = 0, y = 0]) => new Vector2(x, y))
    .reverse(),
  32,
);

const railHeight = 0.062;
const railY = 0.012;

function Goal({
  side,
  barRef,
}: {
  side: number;
  barRef?: Ref<MeshStandardMaterial>;
}) {
  const color = seatColors[side === 1 ? 0 : 1];
  const endRail = (width - goalWidth) / 2 + railWidth;
  return (
    <>
      {[-1, 1].map((edge) => (
        <RoundedBox
          key={edge}
          position={[
            (edge * (goalWidth + endRail)) / 2,
            railY,
            side * (halfLength + railWidth / 2),
          ]}
          args={[endRail, railHeight, railWidth]}
          radius={0.024}
          smoothness={5}
          material={vinyl(rink.rail, 0.28)}
          castShadow
          receiveShadow
        />
      ))}
      {/* The slot: a dark mouth under a colored bar. The puck slides beneath. */}
      <mesh
        position={[0, 0.0005, side * (halfLength + airHockeyGoalDepth / 2)]}
        material={vinyl("#1f1140", 0.9)}
      >
        <boxGeometry args={[goalWidth, 0.003, airHockeyGoalDepth]} />
      </mesh>
      <mesh
        position={[0, 0.02, side * (halfLength + airHockeyGoalDepth)]}
        material={vinyl("#1f1140", 0.9)}
      >
        <boxGeometry args={[goalWidth, 0.04, 0.01]} />
      </mesh>
      <RoundedBox
        position={[0, 0.05, side * (halfLength + railWidth * 0.62)]}
        args={[goalWidth + 0.075, 0.042, railWidth * 1.2]}
        radius={0.02}
        smoothness={5}
        castShadow
      >
        <meshStandardMaterial
          ref={barRef}
          color={color}
          emissive={color}
          emissiveIntensity={0}
          roughness={0.28}
        />
      </RoundedBox>
    </>
  );
}

export function AirHockeyLight({ shadows = true }: { shadows?: boolean }) {
  return (
    <>
      <hemisphereLight args={["#ffffff", "#a793ff", 0.65]} />
      <directionalLight
        castShadow={shadows}
        position={[-1.1, 3.2, 1.1]}
        intensity={1.8}
        color="#fffaf5"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1.4}
        shadow-camera-right={1.4}
        shadow-camera-top={1.5}
        shadow-camera-bottom={-1.5}
        shadow-camera-near={1}
        shadow-camera-far={6}
        shadow-radius={4}
        shadow-normalBias={0.004}
      />
    </>
  );
}

export function AirHockeyRink({
  onDraw,
  bars,
}: {
  onDraw?: () => void;
  bars?: readonly [Ref<MeshStandardMaterial>, Ref<MeshStandardMaterial>];
}) {
  const ice = useMemo(createIce, []);
  useEffect(() => () => ice?.dispose(), [ice]);
  return (
    <>
      <SoftShadow
        position={[0.05, airHockeyFloor + 0.006, 0.05]}
        size={[width * 2.1, length * 1.65]}
        color="#26108f"
        opacity={0.6}
      />
      {[-0.42, 0.42].flatMap((x) =>
        [-0.72, 0.72].map((z) => (
          <mesh
            key={`${x}:${z}`}
            geometry={leg}
            material={vinyl(rink.rail, 0.35)}
            position={[x, -0.2, z]}
          />
        )),
      )}
      <RoundedBox
        position={[0, -0.112, 0]}
        args={[
          width + 2 * railWidth - 0.012,
          0.2,
          length + 2 * railWidth - 0.012,
        ]}
        radius={0.06}
        smoothness={5}
        material={vinyl(rink.body, 0.35)}
      />
      {[-1, 1].map((side) => (
        <RoundedBox
          key={side}
          position={[side * (halfWidth + railWidth - 0.004), -0.11, 0]}
          args={[0.02, 0.05, length * 0.86]}
          radius={0.009}
          material={vinyl("#8468ff", 0.4)}
        />
      ))}
      <mesh
        position={[0, 0.0012, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onAfterRender={onDraw}
        receiveShadow
      >
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial
          color={ice ? "#ffffff" : rink.ice}
          map={ice}
          roughness={0.26}
          envMapIntensity={0.55}
        />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <RoundedBox
            position={[side * (halfWidth + railWidth / 2), railY, 0]}
            args={[railWidth, railHeight, length + 2 * railWidth]}
            radius={0.024}
            smoothness={5}
            material={vinyl(rink.rail, 0.28)}
            castShadow
            receiveShadow
          />
          <Goal side={side} barRef={bars?.[side === 1 ? 0 : 1]} />
        </group>
      ))}
    </>
  );
}
