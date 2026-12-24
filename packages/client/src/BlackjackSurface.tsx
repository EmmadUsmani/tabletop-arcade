import { useEffect, useMemo } from "react";
import {
  CanvasTexture,
  LatheGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
} from "three";
import {
  atSeat,
  dealerPosition,
  seatAngles,
  seatPosition,
  wagerPosition,
} from "./blackjackLayout";
import { vinyl } from "./design/Pawn";
import { pieceColor } from "./design/palette";
import { drawSuit } from "./design/suits";
import { SoftShadow } from "./design/World";
import { feltRadius, tableScale } from "./homeTableMotion";

/** Every world shares one floor height, so the home camera can fly between. */
export const blackjackFloor = -2.1;

const felt = {
  deep: "#3a2790",
  wedge: "#442f9f",
  dealer: "#5a42bf",
  line: "#7a63dc",
};

function createFelt() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1370;
  const pen = canvas.getContext("2d");
  if (!pen) return;

  const radiusX = feltRadius * tableScale.x;
  const radiusZ = feltRadius * tableScale.z;
  pen.translate(canvas.width / 2, canvas.height / 2);
  pen.scale(canvas.width / (2 * radiusX), canvas.height / (2 * radiusZ));
  pen.fillStyle = felt.deep;
  pen.fillRect(-radiusX, -radiusZ, 2 * radiusX, 2 * radiusZ);

  // One wedge of the board per seat, fanned out from the dealer.
  const [, , dealerZ] = dealerPosition;
  const edges = [-180, -94, -57, -19, 19, 57, 94, 180];
  pen.fillStyle = felt.wedge;
  for (const [index, from] of edges.entries()) {
    const to = edges[index + 1];
    if (to === undefined || index % 2 === 0) continue;
    pen.beginPath();
    pen.moveTo(0, dealerZ);
    for (const degrees of [from, (from + to) / 2, to]) {
      const angle = (degrees * Math.PI) / 180;
      const [x, , z] = seatPosition(angle);
      pen.lineTo(x * 3, dealerZ + (z - dealerZ) * 3);
    }
    pen.fill();
  }

  // The dealer's own half moon.
  pen.fillStyle = felt.dealer;
  pen.beginPath();
  pen.ellipse(0, -radiusZ - 0.1, 3.35, 2.42, 0, 0, 2 * Math.PI);
  pen.fill();
  pen.strokeStyle = felt.line;
  pen.lineWidth = 0.05;
  pen.beginPath();
  pen.ellipse(0, -radiusZ - 0.1, 3.52, 2.59, 0, 0, 2 * Math.PI);
  pen.stroke();

  pen.fillStyle = felt.line;
  for (const [index, suit] of (
    ["spades", "hearts", "clubs", "diamonds"] as const
  ).entries()) {
    const angle = ((index - 1.5) * 17 * Math.PI) / 180;
    pen.save();
    pen.translate(
      Math.sin(angle) * 3.05,
      -radiusZ - 0.1 + Math.cos(angle) * 3.05,
    );
    pen.scale(1, -1);
    pen.rotate(angle);
    pen.scale(1, -1);
    drawSuit(pen, suit, 0, 0, 0.42);
    pen.restore();
  }

  for (const [seat, angle] of seatAngles.entries()) {
    const color = pieceColor(seat);
    pen.save();
    const [cardX, , cardZ] = atSeat([0, 0, -0.12], angle);
    pen.translate(cardX, cardZ);
    pen.rotate(-angle);
    pen.fillStyle = felt.deep;
    pen.globalAlpha = 0.55;
    pen.beginPath();
    pen.roundRect(-0.52, -0.62, 1.04, 1.24, 0.16);
    pen.fill();
    pen.globalAlpha = 1;
    pen.restore();

    const [x, , z] = atSeat(wagerPosition(0, 1), angle);
    pen.save();
    pen.translate(x, z);
    pen.fillStyle = felt.deep;
    pen.beginPath();
    pen.arc(0, 0, 0.31, 0, 2 * Math.PI);
    pen.fill();
    pen.strokeStyle = color;
    pen.lineWidth = 0.055;
    pen.beginPath();
    pen.arc(0, 0, 0.285, 0, 2 * Math.PI);
    pen.stroke();
    pen.restore();
  }

  // A soft painted shade where the felt meets the rail.
  const shade = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, "rgba(20,8,60,0)");
  shade.addColorStop(0.86, "rgba(20,8,60,0)");
  shade.addColorStop(1, "rgba(20,8,60,0.42)");
  pen.scale(radiusX, radiusZ);
  pen.fillStyle = shade;
  pen.fillRect(-1, -1, 2, 2);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

const profile = (points: readonly (readonly [number, number])[]) =>
  points.map(([x, y]) => new Vector2(x, y));

const rail = new TorusGeometry(3.69, 0.27, 22, 120);
const skirt = new LatheGeometry(
  profile([
    [0, -0.62],
    [2.95, -0.62],
    [3.3, -0.56],
    [3.62, -0.3],
    [3.72, -0.02],
  ]),
  96,
);
const foot = new LatheGeometry(
  profile([
    [0.95, -0.6],
    [0.8, -0.95],
    [0.78, -1.35],
    [1.05, -1.68],
    [1.62, -1.86],
    [1.75, -1.95],
    [1.75, -2.04],
    [1.68, -2.1],
  ]).reverse(),
  64,
);

export function BlackjackLight() {
  return (
    <>
      <hemisphereLight args={["#ffffff", "#ff9a80", 0.55]} />
      <directionalLight
        castShadow
        position={[-3.4, 9, 4.4]}
        intensity={2}
        color="#fffaf5"
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-radius={5}
        shadow-normalBias={0.02}
      />
    </>
  );
}

export function BlackjackSurface({ onDraw }: { onDraw?: () => void }) {
  const map = useMemo(createFelt, []);
  useEffect(() => () => map?.dispose(), [map]);

  return (
    <>
      <BlackjackLight />
      <SoftShadow
        position={[0.4, blackjackFloor + 0.03, 0.2]}
        size={[14.5, 10]}
        color="#a01528"
        opacity={0.55}
      />
      <group scale={[tableScale.x, 1, tableScale.z]}>
        <mesh geometry={skirt} material={vinyl("#6a4bf5", 0.45)} />
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          onAfterRender={onDraw}
          receiveShadow
        >
          <circleGeometry args={[feltRadius, 96]} />
          <meshStandardMaterial
            color={map ? "#ffffff" : felt.deep}
            map={map}
            roughness={0.96}
            envMapIntensity={0.5}
          />
        </mesh>
        <mesh
          geometry={rail}
          material={vinyl("#fffaf4", 0.3)}
          position={[0, -0.03, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        />
      </group>
      {[-1.9, 1.9].map((x) => (
        <mesh
          key={x}
          geometry={foot}
          material={vinyl("#ffd23f", 0.4)}
          position={[x, 0, 0]}
        />
      ))}
    </>
  );
}
