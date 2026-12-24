import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { atSeat, seatAngles, wagerPosition } from "./blackjackLayout";
import { cardSymbols } from "./cardSymbols";
import { feltRadius, tableScale } from "./homeTableMotion";
import { Studio, wool } from "./Studio";

function createFelt() {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 1024;
  const ink = canvas.getContext("2d");
  if (!ink) return;

  const radiusX = feltRadius * tableScale.x;
  const radiusZ = feltRadius * tableScale.z;
  ink.translate(canvas.width / 2, canvas.height / 2);
  ink.scale(canvas.width / (2 * radiusX), canvas.height / (2 * radiusZ));

  const dye = ink.createRadialGradient(-1.8, -0.8, 0.3, 0, 0, 5.2);
  dye.addColorStop(0, "#af3250");
  dye.addColorStop(1, "#390e24");
  ink.fillStyle = dye;
  ink.fillRect(-radiusX, -radiusZ, 2 * radiusX, 2 * radiusZ);

  ink.strokeStyle = "#b5a476";
  ink.lineWidth = 0.018;
  ink.beginPath();
  ink.ellipse(0, 0, radiusX - 0.25, radiusZ - 0.22, 0, 0, 2 * Math.PI);
  ink.stroke();
  ink.strokeStyle = "#b7656d";
  ink.lineWidth = 0.012;
  ink.beginPath();
  ink.ellipse(0, 0, radiusX - 0.34, radiusZ - 0.31, 0, 0, 2 * Math.PI);
  ink.stroke();

  const spot = wagerPosition(0, 1);
  for (const angle of seatAngles) {
    const [x, , z] = atSeat(spot, angle);
    ink.save();
    ink.translate(x, z);
    ink.rotate(-angle);
    ink.fillStyle = "#68132c";
    ink.strokeStyle = "#c6b17c";
    ink.lineWidth = 0.015;
    ink.beginPath();
    ink.ellipse(0, 0, 0.32, 0.24, 0, 0, 2 * Math.PI);
    ink.fill();
    ink.stroke();
    ink.strokeStyle = "#cb8066";
    ink.lineWidth = 0.008;
    ink.beginPath();
    ink.ellipse(0, 0, 0.27, 0.19, 0, 0, 2 * Math.PI);
    ink.stroke();
    ink.restore();
  }

  ink.font = "0.38px Georgia, serif";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  const suits = ["spades", "hearts", "clubs", "diamonds"] as const;
  for (const [index, suit] of suits.entries()) {
    const x = (index - 1.5) * 0.53;
    ink.save();
    ink.translate(x, -0.57);
    ink.rotate(Math.PI / 4);
    ink.strokeStyle = "#cc8171";
    ink.lineWidth = 0.012;
    ink.strokeRect(-0.165, -0.165, 0.33, 0.33);
    ink.restore();
    ink.fillStyle = "#bea97e";
    ink.fillText(cardSymbols[suit], x, -0.54);
  }

  ink.fillStyle = "#edc699";
  ink.font = "bold 0.34px Georgia,serif";
  ink.fillText("B L A C K J A C K", 0, 0.03);
  ink.font = "bold 0.135px Arial,sans-serif";
  ink.fillText("P A Y S    3   T O   2", 0, 0.39);
  ink.lineWidth = 0.012;
  ink.strokeStyle = "#dfa779";
  for (const side of [-1, 1]) {
    ink.beginPath();
    ink.moveTo(0.89 * side, 0.39);
    ink.lineTo(1.55 * side, 0.39);
    ink.stroke();
  }
  wool(ink);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function BlackjackSurface({ onDraw }: { onDraw?: () => void }) {
  const felt = useMemo(createFelt, []);
  useEffect(() => () => felt?.dispose(), [felt]);

  return (
    <>
      <Studio />
      <ambientLight intensity={0.65} />
      <directionalLight
        castShadow
        position={[-3, 6, 3]}
        intensity={2.05}
        color="#fff0cd"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-normalBias={0.015}
      />
      {[-2.18, 2.18].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, -0.78, 0]}>
            <cylinderGeometry args={[0.46, 0.32, 0.92, 32]} />
            <meshStandardMaterial color="#422a21" roughness={0.66} />
          </mesh>
          <mesh position={[0, -1.21, 0]} scale={[1.12, 1, 1.8]}>
            <cylinderGeometry args={[0.45, 0.51, 0.11, 32]} />
            <meshStandardMaterial color="#30221d" roughness={0.58} />
          </mesh>
        </group>
      ))}
      <group scale={[tableScale.x, 1, tableScale.z]}>
        <mesh position={[0, -0.23, 0]} receiveShadow>
          <cylinderGeometry args={[3.65, 3.46, 0.31, 96]} />
          <meshStandardMaterial color="#523326" roughness={0.52} />
        </mesh>
        <mesh position={[0, -0.101, 0]}>
          <cylinderGeometry args={[3.652, 3.633, 0.036, 96]} />
          <meshStandardMaterial
            color="#bf9357"
            metalness={0.38}
            roughness={0.44}
          />
        </mesh>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          onAfterRender={onDraw}
          receiveShadow
        >
          <circleGeometry args={[feltRadius, 96]} />
          <meshStandardMaterial
            color={felt ? "#ffffff" : "#245746"}
            map={felt}
            roughness={1}
          />
        </mesh>
        <mesh position={[0, -0.055, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.505, 0.15, 16, 96]} />
          <meshStandardMaterial color="#25131a" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.376, 0.012, 8, 96]} />
          <meshStandardMaterial color="#c6a478" roughness={0.59} />
        </mesh>
      </group>
    </>
  );
}
