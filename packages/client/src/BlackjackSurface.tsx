import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { atSeat, station, wagerPosition } from "./blackjackLayout";
import { cardSymbols } from "./cardSymbols";
import { Glow, LuckyCat, River } from "./Festival";
import { feltRadius, tableScale } from "./homeTableMotion";

function createFelt(count: number) {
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
  dye.addColorStop(0, "#c83c61");
  dye.addColorStop(1, "#71143e");
  ink.fillStyle = dye;
  ink.fillRect(-radiusX, -radiusZ, 2 * radiusX, 2 * radiusZ);

  ink.strokeStyle = "#ffc772";
  ink.lineWidth = 0.018;
  ink.beginPath();
  ink.ellipse(0, 0, radiusX - 0.25, radiusZ - 0.22, 0, 0, 2 * Math.PI);
  ink.stroke();
  ink.strokeStyle = "#ee8192";
  ink.lineWidth = 0.012;
  ink.beginPath();
  ink.ellipse(0, 0, radiusX - 0.34, radiusZ - 0.31, 0, 0, 2 * Math.PI);
  ink.stroke();

  ink.save();
  ink.strokeStyle = "#ffc27b44";
  ink.lineWidth = 0.012;
  for (let i = 0; i < 40; i++) {
    ink.rotate(Math.PI / 20);
    ink.beginPath();
    ink.ellipse(0, 0.73, 0.13, 0.38, 0, 0, Math.PI * 2);
    ink.stroke();
  }
  ink.restore();
  ink.font = "900 .31px sans-serif";
  ink.textAlign = "center";
  ink.fillStyle = "#ffd299";
  ink.fillText("LUCKY CATS", 0, 0.135);
  ink.font = "bold .165px sans-serif";
  ink.fillText("BLACKJACK PAYS 3 : 2", 0, 0.452);
  const spot = wagerPosition(0, 1, count);
  for (let i = 0; i < count; i++) {
    const { angle, position } = station(i, count);
    const [x, , z] = atSeat(spot, angle, position);
    ink.save();
    ink.translate(x, z);
    ink.rotate(-angle);
    ink.fillStyle = "#8c1c46";
    ink.strokeStyle = "#f3986d";
    ink.lineWidth = 0.015;
    ink.beginPath();
    ink.ellipse(0, 0, 0.32, 0.24, 0, 0, 2 * Math.PI);
    ink.fill();
    ink.stroke();
    ink.strokeStyle = "#de6965";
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
    ink.strokeStyle = "#f88187";
    ink.lineWidth = 0.012;
    ink.strokeRect(-0.165, -0.165, 0.33, 0.33);
    ink.restore();
    ink.fillStyle = "#ffce8f";
    ink.fillText(cardSymbols[suit], x, -0.54);
  }

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function BlackjackSurface({
  onDraw,
  count = 7,
}: {
  onDraw?: () => void;
  count?: number;
}) {
  const felt = useMemo(() => createFelt(count), [count]);
  useEffect(() => () => felt?.dispose(), [felt]);

  return (
    <>
      <group position={[0, -0.61, 0]} scale={1.03}>
        <River />
      </group>
      <group position={[0, 0.68, -3.56]} scale={0.992} rotation={[-0.24, 0, 0]}>
        <LuckyCat />
      </group>
      <hemisphereLight args={["#fff2fa", "#ffb6c4", 1.45]} />
      {[-1, 1].flatMap((s) =>
        [-2, -1, 0, 1, 2].map((j) => (
          <group
            key={s * 10 + j}
            position={[s * (5.33 - 0.22 * j * j), -0.19, j * 1.47]}
          >
            <mesh>
              <cylinderGeometry args={[0.24, 0.29, 0.54, 16]} />
              <meshStandardMaterial color="#a2304c" />
            </mesh>
            <group position={[0, 0.48, 0]}>
              <Glow size={1.85} />
            </group>
            <mesh position={[0, 0.345, 0]} scale={[1, 1.23, 1]}>
              <sphereGeometry args={[0.276, 24, 18]} />
              <meshStandardMaterial color="#ff8131" emissive="#ff6411" />
            </mesh>
            <mesh position={[0, 0.652, 0]}>
              <cylinderGeometry args={[0.139, 0.151, 0.082, 16]} />
              <meshStandardMaterial color="#632746" />
            </mesh>
          </group>
        )),
      )}

      <directionalLight
        castShadow
        position={[-3, 6, 3]}
        intensity={1.8}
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
          <meshStandardMaterial color="#a82c43" roughness={0.52} />
        </mesh>
        <mesh position={[0, -0.101, 0]}>
          <cylinderGeometry args={[3.652, 3.633, 0.036, 96]} />
          <meshStandardMaterial
            color="#ffb644"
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
          <meshStandardMaterial color="#5f2047" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.376, 0.012, 8, 96]} />
          <meshStandardMaterial color="#ffcc6b" roughness={0.59} />
        </mesh>
      </group>
    </>
  );
}
