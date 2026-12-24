import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { atSeat, seatAngles, wagerPosition } from "./blackjackLayout";
import { cardSymbols } from "./cardSymbols";
import { feltRadius, tableScale } from "./homeTableMotion";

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
  dye.addColorStop(0, "#137565");
  dye.addColorStop(1, "#062524");
  ink.fillStyle = dye;
  ink.fillRect(-radiusX, -radiusZ, 2 * radiusX, 2 * radiusZ);

  ink.strokeStyle = "#b5a476";
  ink.lineWidth = 0.018;
  ink.beginPath();
  ink.ellipse(0, 0, radiusX - 0.25, radiusZ - 0.22, 0, 0, 2 * Math.PI);
  ink.stroke();
  ink.strokeStyle = "#6c8b6d";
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
    ink.fillStyle = "#103f37";
    ink.strokeStyle = "#c6b17c";
    ink.lineWidth = 0.015;
    ink.beginPath();
    ink.ellipse(0, 0, 0.32, 0.24, 0, 0, 2 * Math.PI);
    ink.fill();
    ink.stroke();
    ink.strokeStyle = "#879665";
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
    ink.strokeStyle = "#779276";
    ink.lineWidth = 0.012;
    ink.strokeRect(-0.165, -0.165, 0.33, 0.33);
    ink.restore();
    ink.fillStyle = "#bea97e";
    ink.fillText(cardSymbols[suit], x, -0.54);
  }

  ink.fillStyle = "#e8c38b";
  ink.font = "bold .25px Georgia";
  ink.fillText("BLACKJACK   PAYS   3  :  2", 0, 0.03);
  ink.font = ".16px Georgia";
  ink.fillText("DEALER STANDS ON ALL 17s", 0, 0.32);
  const image = ink.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (Math.random() - 0.5) * 18;
    for (let j = 0; j < 3; j++)
      image.data[i + j] = (image.data[i + j] ?? 0) + grain;
  }
  ink.putImageData(image, 0, 0);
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
      <ambientLight intensity={0.3} />
      <pointLight position={[0, 3, 1]} intensity={16} color="#ffffe2" />
      <directionalLight
        castShadow
        position={[-3, 6, 3]}
        intensity={1.35}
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
        {[3.413, 3.593].map((r) => (
          <mesh key={r} rotation-x={-Math.PI / 2} position-y={0.067}>
            <torusGeometry args={[r, 0.009, 8, 160]} />
            <meshStandardMaterial color="#bd9049" metalness={0.6} />
          </mesh>
        ))}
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
          <meshStandardMaterial color="#231719" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.376, 0.012, 8, 96]} />
          <meshStandardMaterial color="#c6a478" roughness={0.59} />
        </mesh>
      </group>
    </>
  );
}
