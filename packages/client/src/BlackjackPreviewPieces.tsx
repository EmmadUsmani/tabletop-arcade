import { useThree } from "@react-three/fiber";
import { cardRanks, cardSuits } from "@tabletop-arcade/shared";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { Color, type Group, type InstancedMesh, Object3D } from "three";
import { cardSymbols } from "./cardSymbols";
import { HomeTableControls } from "./HomeTableControls";
import {
  cardLength,
  cardWidth,
  chipRestHeight,
  chipStackSpacing,
} from "./homeTableMotion";
import { sound } from "./sound";
import { Card, Chip, ChipStack } from "./TablePieces";

// Cycle through the ranks and suits together so each deal varies both.
const deckCards = Array.from(
  { length: cardRanks.length * cardSuits.length },
  (_, index) => ({
    rank: cardRanks[index % cardRanks.length],
    suit: cardSuits[index % cardSuits.length],
  }),
).flatMap(({ rank, suit }) =>
  rank &&
  suit &&
  !(rank === "A" && suit === "spades") &&
  !(rank === "K" && suit === "hearts")
    ? [{ rank, suit }]
    : [],
);

const deckScale = 0.69;
const layerHeight = 0.007;
const deckAngle = -0.18;
const deckX = 0.15;
const deckZ = -1.51;
const dealFrom = (remaining: number): [number, number, number] => [
  deckX,
  layerHeight * (remaining + 1),
  deckZ,
];

function Deck({
  root,
  count,
}: {
  root: RefObject<Group | null>;
  count: number;
}) {
  const paper = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = paper.current;
    if (!mesh) return;
    const layer = new Object3D();
    const edge = new Color("#d1b98e");
    const face = new Color("#fff5dc");
    for (let index = 0; index < deckCards.length - 1; index += 1) {
      layer.position.y = layerHeight * (index + 1);
      layer.position.x = 0.004 * Math.sin(index * 4.7);
      layer.updateMatrix();
      mesh.setMatrixAt(index, layer.matrix);
      mesh.setColorAt(index, index % 2 === 0 ? edge : face);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);

  return (
    <group ref={root} position={[deckX, 0, deckZ]} rotation={[0, deckAngle, 0]}>
      <instancedMesh
        ref={paper}
        args={[undefined, undefined, deckCards.length - 1]}
        count={Math.max(0, count - 1)}
        frustumCulled={false}
        castShadow
      >
        <boxGeometry
          args={[cardWidth * deckScale, 0.006, cardLength * deckScale]}
        />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      {count > 0 && (
        <Card
          rank=""
          suit=""
          color="#dfcfab"
          position={[0, count * layerHeight, 0]}
          scale={deckScale}
          thickness={0.2}
        />
      )}
    </group>
  );
}

const chipStacks = [
  { x: 1.1, z: -0.02, count: 4, color: "#ff4536", accent: "#fff9e3" },
  { x: 1.75, z: -0.22, count: 7, color: "#ff4536", accent: "#fff9e3" },
  { x: 1.56, z: 0.55, count: 1, color: "#ffbf19", accent: "#19367a" },
  { x: 2.13, z: 0.6, count: 1, color: "#ffbf19", accent: "#19367a" },
];

export function BlackjackPreviewPieces({
  interactive,
  action,
  onDraw,
}: {
  interactive: boolean;
  action?: RefObject<(() => void) | null>;
  onDraw?: () => void;
}) {
  const pieces = useRef<Group>(null);
  const deck = useRef<Group>(null);
  const { invalidate } = useThree();
  const [dealt, setDealt] = useState(0);

  useLayoutEffect(() => {
    if (!interactive || !action) return;
    action.current = () => {
      if (dealt === deckCards.length) return;
      setDealt((count) => Math.min(deckCards.length, count + 1));
      sound.play("slide");
      invalidate();
    };
    return () => {
      action.current = null;
    };
  }, [action, dealt, interactive, invalidate]);

  return (
    <>
      {action && <Deck root={deck} count={deckCards.length - dealt} />}
      <group ref={pieces}>
        <Card
          rank="A"
          suit="♠"
          color="#132657"
          position={[-0.89, 0.042, 0.14]}
          angle={0.22}
          flippable={Boolean(action)}
        />
        <Card
          rank="K"
          suit="♥"
          color="#f03335"
          position={[-0.02, 0.077, 0.28]}
          angle={-0.15}
          flippable={Boolean(action)}
          onDraw={onDraw}
        />
        {action
          ? chipStacks.flatMap(({ x, z, count, color, accent }) =>
              Array.from({ length: count }, (_, index) => ({
                height: chipRestHeight + index * chipStackSpacing,
                angle: index * 0.31,
              })).map(({ height, angle }) => (
                <group
                  key={`${x}-${height}`}
                  position={[x, height, z]}
                  rotation={[0, angle, 0]}
                >
                  <Chip color={color} accent={accent} />
                </group>
              )),
            )
          : chipStacks
              .slice(0, 3)
              .map(({ x, z, count, color, accent }) => (
                <ChipStack
                  key={x}
                  position={[x, 0, z]}
                  count={Math.max(count, 2)}
                  color={color}
                  accent={accent}
                />
              ))}
        {deckCards.slice(0, dealt).map(({ rank, suit }, index) => (
          <group
            key={`${rank}-${suit}`}
            position={[
              -1.34 + (index % 8) * 0.36,
              0.012 + ((index % 8) + Math.floor(index / 8)) * 0.009,
              1.66 + Math.floor(index / 8) * 0.11,
            ]}
            rotation={[0, 0.1 - (index % 8) * 0.029, Math.PI]}
            userData={{
              flippable: true,
              size: deckScale,
              dealFrom: dealFrom(deckCards.length - index - 1),
            }}
          >
            <Card
              rank={rank}
              suit={cardSymbols[suit]}
              color={
                suit === "hearts" || suit === "diamonds" ? "#f03335" : "#132657"
              }
              position={[0, 0, 0]}
              scale={deckScale}
              thickness={0.22}
              flippable
            />
          </group>
        ))}
      </group>
      {action && (
        <HomeTableControls
          root={pieces}
          deck={deck}
          deal={action}
          interactive={interactive}
        />
      )}
    </>
  );
}
