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

  ink.fillStyle = rank ? "#fff5dc" : "#582240";
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.strokeStyle = "#dfcfab";
  ink.lineWidth = 2;
  ink.strokeRect(10, 10, 236, 364);
  ink.fillStyle = color;
  ink.textBaseline = "middle";
  ink.textAlign = "center";
  ink.font = "140px Georgia, serif";
  if (rank) {
    const n = Number(rank);
    if (n >= 2 && n <= 10) {
      ink.font = "52px Georgia, serif";
      const rows = n < 4 ? 2 : n < 6 ? 2 : n < 9 ? 3 : 4;
      for (let row = 0; row < rows; row++) {
        for (const x of n < 4 ? [128] : [83, 173]) {
          ink.save();
          ink.translate(x, 88 + (row * 214) / (rows - 1));
          if (row * 2 >= rows) ink.rotate(Math.PI);
          ink.fillText(suit, 0, 3);
          ink.restore();
        }
      }
      if (n === 7 || n === 8 || n === 10) {
        ink.fillText(suit, 128, n === 10 ? 124 : 142);
        if (n !== 7) ink.fillText(suit, 128, n === 10 ? 265 : 249);
      } else if (n % 2) ink.fillText(suit, 128, 195);
    } else {
      ink.save();
      ink.translate(128, 192);
      ink.rotate(Math.PI / 4);
      ink.strokeStyle = "#c89746";
      ink.lineWidth = 5;
      ink.strokeRect(-65, -65, 130, 130);
      ink.restore();
      ink.fillText(suit, 128, 199);
    }
  } else {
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
    ink.font = "bold 62px Georgia, serif";
    ink.fillText(rank, 44, 49);
    ink.font = "48px Georgia, serif";
    ink.fillText(suit, 44, 103);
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

export function Chip({ color, accent }: { color: string; accent: string }) {
  return (
    <>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[chipRadius, chipRadius, 0.075, 40]} />
        <meshStandardMaterial color={color} roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.038, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.19, 0.205, 40]} />
        <meshStandardMaterial color={accent} />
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
