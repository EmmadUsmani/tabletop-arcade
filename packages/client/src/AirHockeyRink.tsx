import { RoundedBox } from "@react-three/drei";
import { airHockeyTable } from "@tabletop-arcade/shared";
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import {
  airHockeyGoalDepth,
  airHockeyRailWidth as railWidth,
} from "./airHockeyCamera";

const { width, length, goalWidth } = airHockeyTable;
const halfWidth = width / 2;
const halfLength = length / 2;
export const seatColors = ["#ff2546", "#008dff"] as const;

function createIce() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 896;
  const ink = canvas.getContext("2d");
  if (!ink) return;
  const wash = ink.createLinearGradient(0, 0, canvas.width, 0);
  wash.addColorStop(0, "#48cefa");
  wash.addColorStop(0.22, "#c9e5f1");
  wash.addColorStop(0.78, "#c9e5f1");
  wash.addColorStop(1, "#48cefa");
  ink.fillStyle = wash;
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.fillStyle = "#2846648c";
  ink.beginPath();
  for (let row = 12; row < canvas.height; row += 16) {
    for (let column = 12; column < canvas.width; column += 16) {
      ink.moveTo(column + 1.35, row);
      ink.arc(column, row, 1.35, 0, 2 * Math.PI);
    }
  }
  ink.fill();
  for (const end of [0, 1]) {
    const glow = ink.createLinearGradient(
      0,
      end * 896,
      0,
      end * 896 + (end ? -1 : 1) * 280,
    );
    glow.addColorStop(0, end ? "#ff285b99" : "#087affbb");
    glow.addColorStop(1, "#ffffff00");
    ink.fillStyle = glow;
    ink.fillRect(0, 0, 512, 896);
  }
  // Grazing light from the two rail strips and fine skate marks in the acrylic.
  for (const start of [0, 512]) {
    const spill = ink.createLinearGradient(start, 0, start === 0 ? 48 : 464, 0);
    spill.addColorStop(0, "#03081abd");
    spill.addColorStop(0.23, "#e9ffff7a");
    spill.addColorStop(1, "#ffffff00");
    ink.fillStyle = spill;
    ink.fillRect(0, 0, 512, 896);
  }
  ink.lineWidth = 0.6;
  for (let i = 0; i < 1700; i++) {
    ink.strokeStyle = i % 2 ? "#07346210" : "#ffffff46";
    const angle = Math.random() * 6.28;
    ink.beginPath();
    ink.arc(
      Math.random() * 512,
      Math.random() * 896,
      10 + Math.random() * 80,
      angle,
      angle + Math.random() * 1.6,
    );
    ink.stroke();
  }
  ink.translate(256, 448);
  ink.rotate(-Math.PI / 2);
  ink.fillStyle = "#49799844";
  ink.font = "italic bold 23px Arial";
  ink.textAlign = "center";
  ink.fillText("TABLETOP", 0, -10);
  ink.fillText("ARCADE", 0, 25);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function Goal({ side }: { side: number }) {
  const color = seatColors[side === 1 ? 0 : 1];
  const endRail = (width - goalWidth) / 2 + railWidth;
  const goalZ = side * (halfLength + airHockeyGoalDepth / 2);
  return (
    <>
      {[-1, 1].map((edge) => (
        <RoundedBox
          key={edge}
          position={[
            (edge * (goalWidth + endRail)) / 2,
            0.013,
            side * (halfLength + railWidth / 2),
          ]}
          args={[endRail, 0.042, railWidth]}
          radius={0.006}
        >
          <meshStandardMaterial
            color="#344559"
            metalness={0.46}
            envMapIntensity={3.8}
            roughness={0.25}
          />
        </RoundedBox>
      ))}
      <RoundedBox
        position={[0, -0.027, goalZ]}
        args={[goalWidth + 0.048, 0.046, airHockeyGoalDepth]}
        radius={0.009}
      >
        <meshStandardMaterial color="#132437" roughness={0.7} />
      </RoundedBox>
      <mesh position={[0, -0.003, goalZ]}>
        <boxGeometry args={[goalWidth, 0.002, airHockeyGoalDepth]} />
        <meshStandardMaterial color="#10191e" roughness={0.86} />
      </mesh>
      {[-1, 1].map((edge) => (
        <RoundedBox
          key={edge}
          position={[edge * (goalWidth / 2 + 0.012), 0.019, goalZ]}
          args={[0.024, 0.046, airHockeyGoalDepth]}
          radius={0.006}
        >
          <meshStandardMaterial color="#30536a" metalness={0.3} />
        </RoundedBox>
      ))}
      <RoundedBox
        position={[0, 0.041, side * (halfLength + airHockeyGoalDepth - 0.014)]}
        args={[goalWidth + 0.048, 0.021, 0.028]}
        radius={0.007}
      >
        <meshStandardMaterial color="#233950" metalness={0.28} />
      </RoundedBox>
      <mesh
        position={[0, 0.052, side * (halfLength + airHockeyGoalDepth - 0.014)]}
      >
        <boxGeometry args={[goalWidth - 0.015, 0.001, 0.01]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh
        position={[0, 0.003, side * halfLength]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry
          args={[
            goalWidth * 0.595,
            goalWidth * 0.61,
            48,
            1,
            side === 1 ? 0 : Math.PI,
            Math.PI,
          ]}
        />
        <meshBasicMaterial color={side === 1 ? "#fc3454" : "#007af9"} />
      </mesh>
    </>
  );
}

export function AirHockeyRink({ onDraw }: { onDraw?: () => void }) {
  const ice = useMemo(createIce, []);
  useEffect(() => () => ice?.dispose(), [ice]);
  return (
    <>
      {[-1, 1].map((end) => (
        <RoundedBox
          key={end}
          position={[0, -0.255, end * 0.62]}
          args={[0.91, 0.36, 0.15]}
          radius={0.027}
        >
          <meshStandardMaterial color="#192935" roughness={0.56} />
        </RoundedBox>
      ))}
      <RoundedBox
        position={[0, -0.072, 0]}
        args={[width + 2 * railWidth, 0.117, length + 2 * railWidth]}
        radius={0.018}
      >
        <meshStandardMaterial
          color="#142c45"
          metalness={0.19}
          roughness={0.48}
        />
      </RoundedBox>
      <mesh position={[0, -0.01, 0]}>
        <boxGeometry args={[width, 0.022, length]} />
        <meshStandardMaterial color="#ccdfe8" />
      </mesh>
      <mesh
        position={[0, 0.0012, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onAfterRender={onDraw}
      >
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial
          color={ice ? "#ffffff" : "#e3eff5"}
          map={ice}
          roughness={0.32}
          envMapIntensity={2}
        />
      </mesh>
      <mesh position={[0, 0.0025, 0]}>
        <boxGeometry args={[width, 0.001, 0.006]} />
        <meshBasicMaterial color="#6e97ac" />
      </mesh>
      <group position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[0.16, 0.166, 64]} />
          <meshBasicMaterial color="#6593aa" />
        </mesh>
        <mesh>
          <circleGeometry args={[0.012, 24]} />
          <meshBasicMaterial color="#6593aa" />
        </mesh>
      </group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <RoundedBox
            position={[side * (halfWidth + railWidth / 2), 0.013, 0]}
            args={[railWidth, 0.042, length + 2 * railWidth]}
            radius={0.007}
          >
            <meshStandardMaterial
              color="#344559"
              metalness={0.46}
              envMapIntensity={3.8}
              roughness={0.25}
            />
          </RoundedBox>
          <mesh position={[side * (halfWidth + 0.012), -0.081, 0]}>
            <boxGeometry args={[0.033, 0.009, length - 0.06]} />
            <meshStandardMaterial color="#597d90" metalness={0.35} />
          </mesh>
          {seatColors.map((color, seat) => (
            <mesh
              key={color}
              position={[
                side * (halfWidth + railWidth / 2),
                0.034,
                (seat === 0 ? 1 : -1) * halfLength * 0.5,
              ]}
            >
              <boxGeometry args={[0.011, 0.002, length * 0.42]} />
              <meshBasicMaterial color={color} />
            </mesh>
          ))}
          <mesh position={[side * (halfWidth + 0.03), -0.049, 0]}>
            <boxGeometry args={[0.004, 0.006, length]} />
            <meshBasicMaterial color="#98eeff" />
          </mesh>
          {[-1, 0, 1].map((i) => (
            <mesh
              key={i}
              position={[side * (halfWidth + 0.014), 0.035, i * halfLength]}
            >
              <cylinderGeometry args={[0.009, 0.009, 0.002, 12]} />
              <meshStandardMaterial
                color="#afbfcd"
                metalness={0.64}
                roughness={0.22}
                envMapIntensity={4}
              />
            </mesh>
          ))}
          <Goal side={side} />
        </group>
      ))}
    </>
  );
}
