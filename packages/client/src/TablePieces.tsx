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

  ink.fillStyle = rank ? "#fffdf6" : "#132744";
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
      ink.font = "56px Georgia, serif";
      const rows = count <= 3 ? count : count <= 8 ? Math.floor(count / 2) : 4;
      for (let i = 0; i < rows; i++) {
        const y = 88 + (208 * i) / (rows - 1);
        for (const x of count <= 3 ? [128] : [83, 173]) {
          ink.save();
          ink.translate(x, y);
          if (y > 192) ink.rotate(Math.PI);
          ink.fillText(suit, 0, 0);
          ink.restore();
        }
      }
      if (count > 3 && count % 2) ink.fillText(suit, 128, 192);
      if (count === 10) {
        ink.fillText(suit, 128, 125);
        ink.fillText(suit, 128, 259);
      }
    } else {
      if (rank === "A") {
        ink.fillText(suit, 128, 201);
      } else {
        for (const angle of [0, Math.PI]) {
          ink.save();
          ink.translate(128, 192);
          ink.rotate(angle);
          ink.fillStyle = "#dbc493";
          ink.fillRect(-58, -136, 116, 136);
          ink.fillStyle = color;
          ink.fillRect(-52, -130, 104, 130);
          ink.fillStyle = "#f0c166";
          ink.beginPath();
          ink.moveTo(-36, -117);
          ink.lineTo(-15, -99);
          ink.lineTo(0, -122);
          ink.lineTo(15, -99);
          ink.lineTo(36, -117);
          ink.lineTo(26, -84);
          ink.lineTo(-26, -84);
          ink.fill();
          ink.fillStyle = "#fffae5";
          ink.font = "bold 62px Georgia,serif";
          ink.fillText(rank, 0, -49);
          ink.font = "29px Georgia,serif";
          ink.fillText(suit, 32, -17);
          ink.restore();
        }
      }
    }
  } else {
    ink.strokeStyle = "#d3a977";
    ink.strokeRect(19, 19, 218, 346);
    ink.save();
    ink.beginPath();
    ink.rect(23, 23, 210, 338);
    ink.clip();
    ink.globalAlpha = 0.48;
    for (let i = -360; i < 580; i += 13) {
      ink.beginPath();
      ink.moveTo(i, 0);
      ink.lineTo(i + 384, 384);
      ink.moveTo(i, 0);
      ink.lineTo(i - 384, 384);
      ink.stroke();
    }
    ink.restore();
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
    ink.font = "bold 48px Georgia, serif";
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
        <meshStandardMaterial color="#fffdf6" roughness={0.8} />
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
function chipFace(value: number, color: string, accent: string) {
  const cached = chipFaces.get(value);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  if (!c) return;
  c.fillStyle = color;
  c.fillRect(0, 0, 128, 128);
  c.translate(64, 64);
  c.fillStyle = accent;
  for (let i = 0; i < 6; i++) {
    c.fillRect(-7, -65, 14, 15);
    c.rotate(Math.PI / 3);
  }
  for (const radius of [44, 40]) {
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.strokeStyle = accent;
    c.lineWidth = 2;
    c.stroke();
  }
  c.font = "bold 34px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(String(value), 0, 2, 64);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  chipFaces.set(value, texture);
  return texture;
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
              map={chipFace(value, color, accent)}
              roughness={0.45}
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
