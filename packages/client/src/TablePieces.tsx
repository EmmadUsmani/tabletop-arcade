import { RoundedBox } from "@react-three/drei";
import { useEffect, useState } from "react";
import { CanvasTexture, CylinderGeometry, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  cardLength,
  cardWidth,
  chipRadius,
  chipRestHeight,
  chipStackSpacing,
} from "./homeTableMotion";

export { chipStackSpacing } from "./homeTableMotion";

function createCardFace(rank: string, suit: string, color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 384;

  const ink = canvas.getContext("2d");
  if (!ink) {
    throw new Error("A 2D canvas is required to draw the preview cards.");
  }

  ink.fillStyle = rank ? "#fff5dc" : "#082c3a";
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.strokeStyle = "#dfcfab";
  ink.lineWidth = 2;
  ink.strokeRect(10, 10, 236, 364);
  ink.fillStyle = color;
  ink.textBaseline = "middle";
  ink.textAlign = "center";
  ink.font = "140px Georgia, serif";
  if (rank) {
    const count = Number(rank);
    if (count >= 2 && count <= 10) {
      ink.font = "60px Georgia,serif";
      const rows = count <= 3 ? count : count < 6 ? 2 : count <= 8 ? 3 : 4;
      for (let i = 0; i < rows; i++) {
        const y = 66 + (i * 252) / (rows - 1);
        for (const x of count <= 3 ? [128] : [82, 174]) {
          ink.save();
          ink.translate(x, y);
          if (y > 192) ink.rotate(Math.PI);
          ink.fillText(suit, 0, 0);
          ink.restore();
        }
      }
      if (count === 5 || count === 9) ink.fillText(suit, 128, 192);
      if (count === 7 || count === 8 || count === 10)
        ink.fillText(suit, 128, 120);
      if (count === 8 || count === 10) ink.fillText(suit, 128, 264);
    } else {
      ink.strokeStyle = color;
      ink.lineWidth = 3;
      ink.strokeRect(54, 90, 148, 204);
      ink.font = "112px Georgia,serif";
      ink.fillText(suit, 128, 196);
      ink.font = "bold 28px Georgia,serif";
      ink.fillText(rank, 128, 122);
      ink.fillText(rank, 128, 265);
    }
  } else {
    ink.strokeStyle = "#ac936d";
    for (let x = 30; x < 234; x += 14)
      for (let y = 30; y < 360; y += 14) ink.strokeRect(x, y, 5, 5);
    ink.fillStyle = "#092335";
    ink.beginPath();
    ink.ellipse(128, 192, 95, 141, 0, 0, Math.PI * 2);
    ink.fill();
    ink.stroke();
    ink.strokeStyle = "#d3a977";
    ink.strokeRect(19, 19, 218, 346);
    ink.lineWidth = 3;
    for (const [x, y] of [
      [128, 192],
      [128, 93],
      [128, 291],
      [59, 192],
      [197, 192],
    ] as const) {
      ink.beginPath();
      ink.moveTo(x, y - 26);
      ink.quadraticCurveTo(x + 7, y - 6, x + 24, y);
      ink.quadraticCurveTo(x + 7, y + 6, x, y + 26);
      ink.quadraticCurveTo(x - 7, y + 6, x - 24, y);
      ink.quadraticCurveTo(x - 7, y - 6, x, y - 26);
      ink.stroke();
    }
  }

  const drawCorner = () => {
    ink.font = "bold 60px Georgia, serif";
    ink.fillText(rank, 39, 47);
    ink.font = "38px Georgia, serif";
    ink.fillText(suit, 39, 88);
  };

  if (rank) {
    drawCorner();
    ink.translate(canvas.width, canvas.height);
    ink.rotate(Math.PI);
    drawCorner();
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function Card({
  rank,
  suit,
  color,
  position,
  angle = 0,
  scale = 1,
  thickness = 1,
  flippable = false,
  onDraw,
}: {
  rank: string;
  suit: string;
  color: string;
  position: [number, number, number];
  angle?: number;
  scale?: number;
  thickness?: number;
  flippable?: boolean;
  onDraw?: () => void;
}) {
  const [textures, setTextures] = useState<{
    face: CanvasTexture;
    back?: CanvasTexture;
  } | null>(null);

  useEffect(() => {
    const face = createCardFace(rank, suit, color);
    const back = flippable ? createCardFace("", "◆", "#dfcfab") : undefined;
    setTextures({ face, back });
    return () => {
      face.dispose();
      back?.dispose();
    };
  }, [rank, suit, color, flippable]);

  return (
    <group
      position={position}
      rotation={[0, angle, 0]}
      scale={[scale, scale * thickness, scale]}
      userData={{ flippable }}
    >
      <RoundedBox
        args={[cardWidth, 0.045, cardLength]}
        radius={0.021}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#fff5dc" roughness={0.8} />
      </RoundedBox>
      {textures?.face && (
        <mesh
          position={[0, 0.024, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onAfterRender={onDraw}
          receiveShadow
        >
          <planeGeometry args={[1.09, 1.65]} />
          <meshStandardMaterial
            map={textures.face}
            roughness={0.8}
            polygonOffset={thickness < 1}
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-2}
          />
        </mesh>
      )}
      {textures?.back && (
        <mesh
          position={[0, -0.024, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[1.09, 1.65]} />
          <meshStandardMaterial
            map={textures.back}
            roughness={0.8}
            polygonOffset={thickness < 1}
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-2}
          />
        </mesh>
      )}
    </group>
  );
}

const chipEdgeStripes = mergeGeometries(
  Array.from(
    { length: 6 },
    (_, stripe) =>
      new CylinderGeometry(
        0.291,
        0.291,
        0.077,
        4,
        1,
        true,
        (stripe * Math.PI) / 3,
        0.22,
      ),
  ),
);

const chipFaces = new Map<number, CanvasTexture>();
function printedChip(value: number, color: string, accent: string) {
  const cached = chipFaces.get(value);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.translate(64, 64);
  ctx.fillStyle = color;
  ctx.fillRect(-64, -64, 128, 128);
  ctx.fillStyle = accent;
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.fillRect(-6, 48, 12, 18);
  }
  ctx.beginPath();
  ctx.arc(0, 0, 41, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font =
    "bold " + (value >= 1000 ? 28 : value >= 100 ? 37 : 49) + "px Arial";
  ctx.fillText(String(value), 0, 2);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  chipFaces.set(value, map);
  return map;
}
export function Chip({
  color,
  accent,
  value,
}: {
  color: string;
  accent: string;
  value?: number;
}) {
  return (
    <>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[chipRadius, chipRadius, 0.075, 40]} />
        <meshStandardMaterial color={color} roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.038, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        {value ? (
          <>
            <circleGeometry args={[chipRadius, 40]} />
            <meshStandardMaterial
              map={printedChip(value, color, accent)}
              roughness={0.54}
            />
          </>
        ) : (
          <>
            <ringGeometry args={[0.19, 0.205, 40]} />
            <meshStandardMaterial color={accent} />
          </>
        )}
      </mesh>
      <mesh geometry={chipEdgeStripes}>
        <meshStandardMaterial color={accent} />
      </mesh>
    </>
  );
}

export function ChipStack({
  position,
  count,
  color,
  accent,
  scale = 1,
}: {
  position: [number, number, number];
  count: number;
  color: string;
  accent: string;
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      {Array.from(
        { length: count },
        (_, index) => chipRestHeight + index * chipStackSpacing,
      ).map((height, index) => (
        <group
          key={height}
          position={[0, height, 0]}
          rotation={[0, index * 0.31, 0]}
        >
          <Chip color={color} accent={accent} />
        </group>
      ))}
    </group>
  );
}
