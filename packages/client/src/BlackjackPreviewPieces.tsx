import { useThree } from "@react-three/fiber";
import { type ChipValue, cardRanks, cardSuits } from "@tabletop-arcade/shared";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { Color, type Group, type InstancedMesh, Object3D } from "three";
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
const deckX = 0.1;
const deckZ = -2;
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
    const edge = new Color("#d9d0ee");
    const face = new Color("#ffffff");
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
          position={[0, count * layerHeight, 0]}
          scale={deckScale}
          thickness={0.2}
        />
      )}
    </group>
  );
}

const chipStacks = [
  { x: 1.32, z: -0.42, count: 4, value: 5 },
  { x: 1.97, z: -0.62, count: 7, value: 25 },
  { x: 1.62, z: 0.28, count: 1, value: 100 },
  { x: 2.28, z: 0.16, count: 2, value: 500 },
] as const satisfies readonly {
  x: number;
  z: number;
  count: number;
  value: ChipValue;
}[];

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
          suit="spades"
          position={[-0.89, 0.042, 0.14]}
          angle={0.22}
          flippable={Boolean(action)}
        />
        <Card
          rank="K"
          suit="hearts"
          position={[-0.02, 0.077, 0.28]}
          angle={-0.15}
          flippable={Boolean(action)}
          onDraw={onDraw}
        />
        {action
          ? chipStacks.flatMap(({ x, z, count, value }) =>
              Array.from({ length: count }, (_, index) => ({
                height: chipRestHeight + index * chipStackSpacing,
                angle: index * 0.31,
              })).map(({ height, angle }) => (
                <group
                  key={`${x}-${height}`}
                  position={[x, height, z]}
                  rotation={[0, angle, 0]}
                >
                  <Chip value={value} />
                </group>
              )),
            )
          : chipStacks
              .slice(0, 3)
              .map(({ x, z, count, value }) => (
                <ChipStack
                  key={x}
                  position={[x, 0, z]}
                  count={Math.max(count, 2)}
                  value={value}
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
              suit={suit}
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
