import { RoundedBox } from "@react-three/drei";
import { useEffect, useState } from "react";
import { CanvasTexture, CylinderGeometry, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { stamp } from "./clubPrint";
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

  ink.fillStyle = rank ? "#fffef7" : "#214adc";
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.strokeStyle = "#d2deff";
  ink.lineWidth = 2;
  ink.strokeRect(10, 10, 236, 364);
  ink.fillStyle = color;
  ink.textBaseline = "middle";
  ink.textAlign = "center";
  ink.font = "167px Georgia, serif";
  if (rank) {
    ink.fillText(suit, 128, 201);
  } else {
    ink.strokeStyle = "#fffde1";
    ink.lineWidth = 5;
    ink.strokeRect(16, 16, 224, 352);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 12; j++) {
        ink.fillStyle = "#648dff";
        ink.fillRect(26 + i * 28, 25 + j * 30, 8, 8);
      }
    stamp(ink, 128, 192, 100, "#ffce36", "#14264b");
  }

  const drawCorner = () => {
    ink.font = "bold 56px Arial";
    ink.fillText(rank, 39, 47);
    ink.font = "38px Georgia, serif";
    ink.fillText(suit, 39, 94);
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
    const back = flippable ? createCardFace("", "◆", "#d2deff") : undefined;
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
        <meshStandardMaterial color="#fffef7" roughness={0.8} />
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
        <ringGeometry args={[0.174, 0.205, 40]} />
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
