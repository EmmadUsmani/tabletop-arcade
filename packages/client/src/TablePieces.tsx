import type { BlackjackCard, ChipValue } from "@tabletop-arcade/shared";
import {
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cardTexture } from "./design/cardArt";
import { chipStyles } from "./design/chipStyles";
import { vinyl } from "./design/Pawn";
import { display } from "./design/palette";
import {
  cardLength,
  cardWidth,
  chipRadius,
  chipRestHeight,
  chipStackSpacing,
} from "./homeTableMotion";

export { chipStackSpacing } from "./homeTableMotion";

function roundedCard(inset: number) {
  const x = cardWidth / 2 - inset;
  const y = cardLength / 2 - inset;
  const r = 0.13 - inset;
  const shape = new Shape();
  shape.moveTo(-x + r, -y);
  shape.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  shape.absarc(x - r, y - r, r, 0, Math.PI / 2);
  shape.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  shape.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI);
  return shape;
}

const cardBody = new ExtrudeGeometry(roundedCard(0), {
  depth: 0.045,
  bevelEnabled: false,
  curveSegments: 6,
});
cardBody.translate(0, 0, -0.0225);
cardBody.rotateX(-Math.PI / 2);

const cardFace = new ShapeGeometry(roundedCard(0.006), 6);
{
  const position = cardFace.getAttribute("position");
  const uv = cardFace.getAttribute("uv");
  for (let index = 0; index < position.count; index++)
    uv.setXY(
      index,
      position.getX(index) / cardWidth + 0.5,
      position.getY(index) / cardLength + 0.5,
    );
}

const cardPaper = vinyl("#fbf8ff", 0.6);
const faceMaterials = new Map<string, MeshStandardMaterial>();
function faceMaterial(rank: string, suit?: BlackjackCard["suit"]) {
  const key = suit ? rank + suit : "back";
  let material = faceMaterials.get(key);
  if (!material) {
    material = new MeshStandardMaterial({
      map: cardTexture(rank, suit),
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    faceMaterials.set(key, material);
  }
  return material;
}

export function Card({
  rank = "",
  suit,
  position,
  angle = 0,
  scale = 1,
  thickness = 1,
  flippable = false,
  onDraw,
}: {
  rank?: string;
  suit?: BlackjackCard["suit"];
  position: [number, number, number];
  angle?: number;
  scale?: number;
  thickness?: number;
  flippable?: boolean;
  onDraw?: () => void;
}) {
  return (
    <group
      position={position}
      rotation={[0, angle, 0]}
      scale={[scale, scale * thickness, scale]}
      userData={{ flippable }}
    >
      <mesh geometry={cardBody} material={cardPaper} castShadow receiveShadow />
      <mesh
        geometry={cardFace}
        material={faceMaterial(rank, suit)}
        position={[0, 0.024, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onAfterRender={onDraw}
        receiveShadow
      />
      {flippable && (
        <mesh
          geometry={cardFace}
          material={faceMaterial("")}
          position={[0, -0.024, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          receiveShadow
        />
      )}
    </group>
  );
}

const chipBody = new LatheGeometry(
  [
    [0, -0.0375],
    [chipRadius - 0.022, -0.0375],
    [chipRadius - 0.006, -0.032],
    [chipRadius, -0.019],
    [chipRadius, 0.019],
    [chipRadius - 0.006, 0.032],
    [chipRadius - 0.022, 0.0375],
    [0, 0.0375],
  ].map(([x = 0, y = 0]) => new Vector2(x, y)),
  44,
);
const chipStripes = mergeGeometries(
  Array.from(
    { length: 6 },
    (_, stripe) =>
      new CylinderGeometry(
        chipRadius + 0.0015,
        chipRadius + 0.0015,
        0.041,
        5,
        1,
        true,
        (stripe * Math.PI) / 3 - 0.17,
        0.34,
      ),
  ),
);
const chipTop = new CircleGeometry(chipRadius - 0.02, 40);
const chipPrints = new Map<ChipValue, MeshStandardMaterial>();

function chipPrint(value: ChipValue) {
  const cached = chipPrints.get(value);
  if (cached) return cached;
  const { color, accent, label } = chipStyles[value];
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const pen = canvas.getContext("2d");
  let map: CanvasTexture | null = null;
  if (pen) {
    pen.fillStyle = color;
    pen.fillRect(0, 0, 256, 256);
    pen.translate(128, 128);
    pen.fillStyle = accent;
    for (let stripe = 0; stripe < 6; stripe++) {
      pen.save();
      pen.rotate((stripe * Math.PI) / 3 + Math.PI / 2);
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.arc(0, 0, 140, -0.18, 0.18);
      pen.fill();
      pen.restore();
    }
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(0, 0, 96, 0, 2 * Math.PI);
    pen.fill();
    pen.fillStyle = accent;
    pen.beginPath();
    pen.arc(0, 0, 80, 0, 2 * Math.PI);
    pen.fill();
    pen.fillStyle = color === "#ffffff" ? "#ffffff" : color;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = `${label.length > 2 ? 72 : label.length > 1 ? 96 : 118}px ${display}`;
    pen.fillText(label, 0, 6);
    map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
  }
  const material = new MeshStandardMaterial({ map, roughness: 0.42 });
  chipPrints.set(value, material);
  return material;
}

export function Chip({ value }: { value: ChipValue }) {
  const { color, accent } = chipStyles[value];
  return (
    <>
      <mesh
        geometry={chipBody}
        material={vinyl(color, 0.42)}
        castShadow
        receiveShadow
      />
      <mesh geometry={chipStripes} material={vinyl(accent, 0.42)} />
      <mesh
        geometry={chipTop}
        material={chipPrint(value)}
        position={[0, 0.0382, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      />
    </>
  );
}

export function ChipStack({
  position,
  count,
  value,
  scale = 1,
}: {
  position: [number, number, number];
  count: number;
  value: ChipValue;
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
          <Chip value={value} />
        </group>
      ))}
    </group>
  );
}
