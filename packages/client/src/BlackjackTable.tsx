import { Html, RoundedBox } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type BlackjackCard,
  type BlackjackOutcome,
  type BlackjackView,
  blackjackTotal,
} from "@tabletop-arcade/shared";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { type Group, MathUtils, PerspectiveCamera, Vector3 } from "three";
import { cardSymbols } from "./cardSymbols";
import { Card, ChipStack } from "./TablePieces";

type Point = [number, number, number];
const shoePosition: Point = [1.14, 0.16, -2.12];
const seatAngles = [0, 38, -38, 76, -76, 112, -112].map(MathUtils.degToRad);
const outcomeLabels: Record<BlackjackOutcome, string> = {
  blackjack: "Blackjack",
  win: "Win",
  push: "Push",
  loss: "Loss",
};

export function SeatCamera({ angle }: { angle: number }) {
  const camera = useThree(({ camera }) => camera);
  const { width, height } = useThree(({ size }) => size);
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    const aspect = width / height;
    const halfWidth = MathUtils.degToRad(aspect < 1 ? 30 : 25);
    const fitHeight = 2 * Math.atan(Math.tan(halfWidth) / aspect);
    camera.position.set(Math.sin(angle) * 8.35, 5.7, Math.cos(angle) * 7.6);
    camera.lookAt(0, 0, 0);
    camera.fov = Math.max(35, MathUtils.radToDeg(fitHeight));
    camera.setViewOffset(width, height, 0, height * 0.075, width, height);
    camera.updateProjectionMatrix();
  }, [angle, camera, height, width]);
  return null;
}

function TableLabel({
  children,
  position,
  portal,
  active = false,
  className = "",
}: {
  children: ReactNode;
  position: Point;
  portal: RefObject<HTMLDivElement | null>;
  active?: boolean;
  className?: string;
}) {
  return (
    <Html
      // Drei accepts a missing ref target at runtime and types it as mounted.
      portal={portal as RefObject<HTMLDivElement>}
      position={position}
      center
      zIndexRange={[1, 0]}
    >
      <div
        aria-hidden="true"
        className={`table-label ${className}`}
        data-active={active}
      >
        {children}
      </div>
    </Html>
  );
}

function DealtCard({
  card,
  position,
  angle,
  scale,
  animate,
  delay,
}: {
  card: BlackjackCard | null;
  position: Point;
  angle: number;
  scale: number;
  animate: boolean;
  delay: number;
}) {
  const group = useRef<Group>(null);
  const seen = useRef(false);
  const faceDown = useRef(card === null);
  const motion = useRef<{
    from: Vector3;
    startsAt: number;
    duration: number;
    flip: boolean;
  } | null>(null);
  const invalidate = useThree(({ invalidate }) => invalidate);
  const covered = card === null;

  useLayoutEffect(() => {
    const object = group.current;
    const entering = !seen.current && animate;
    const flipping = faceDown.current && !covered && animate;
    seen.current = true;
    faceDown.current = covered;
    if (!object?.parent || (!entering && !flipping)) return;
    const from = entering
      ? object.parent.worldToLocal(new Vector3(...shoePosition))
      : object.position.clone();
    motion.current = {
      from,
      startsAt: performance.now() + delay,
      duration: flipping ? 240 : 255,
      flip: flipping,
    };
    object.position.copy(from);
    object.rotation.z = flipping ? Math.PI : 0;
    object.visible = !entering;
    invalidate();
  }, [animate, covered, delay, invalidate]);

  useFrame(() => {
    const object = group.current;
    const move = motion.current;
    if (!object || !move) return;
    const progress = MathUtils.clamp(
      (performance.now() - move.startsAt) / move.duration,
      0,
      1,
    );
    if (progress > 0) {
      const eased = 1 - (1 - progress) ** 2;
      object.visible = true;
      object.position.set(
        MathUtils.lerp(move.from.x, position[0], eased),
        MathUtils.lerp(move.from.y, position[1], eased) +
          Math.sin(Math.PI * progress) * (move.flip ? 0.17 : 0.37),
        MathUtils.lerp(move.from.z, position[2], eased),
      );
      if (move.flip) object.rotation.z = Math.PI * (1 - eased);
    }
    if (progress === 1) motion.current = null;
    else invalidate();
  });

  const red = card?.suit === "hearts" || card?.suit === "diamonds";
  return (
    <group ref={group} position={position}>
      <Card
        rank={card?.rank ?? ""}
        suit={card ? cardSymbols[card.suit] : ""}
        color={red ? "#a73832" : "#20231e"}
        position={[0, 0, 0]}
        angle={angle}
        scale={scale}
        flippable
      />
    </group>
  );
}

function Fan({
  cards,
  scale,
  animate,
  openingOrder,
  openingStride,
  dealer = false,
}: {
  cards: (BlackjackCard | null)[];
  scale: number;
  animate: boolean;
  openingOrder: number;
  openingStride: number;
  dealer?: boolean;
}) {
  const spacing = Math.min(scale * 0.33, 0.67 / Math.max(1, cards.length - 1));
  return cards.map((card, index) => {
    const offset = index - (cards.length - 1) / 2;
    const delay = openingStride
      ? (openingOrder + index * openingStride) * 23
      : dealer && index > 1
        ? 250 + (index - 2) * 62
        : 0;
    return (
      <DealtCard
        // biome-ignore lint/suspicious/noArrayIndexKey: Each slot keeps its identity when the dealer reveals a card.
        key={index}
        card={card}
        position={[offset * spacing, 0.035 + index * 0.009, -offset * 0.022]}
        angle={MathUtils.clamp(-offset * 0.13, -0.41, 0.41)}
        scale={scale}
        animate={animate}
        delay={delay}
      />
    );
  });
}

function Chips({ amount, position }: { amount: number; position: Point }) {
  if (amount <= 0) return null;
  const count = Math.min(5, Math.ceil(amount / 20));
  return (
    <ChipStack
      position={position}
      count={count}
      color={amount >= 20 ? "#ce5b4b" : "#dab075"}
      accent={amount >= 20 ? "#f5d0a3" : "#524941"}
      scale={0.48}
      detailed={false}
    />
  );
}

function DealerPieces() {
  return (
    <>
      <group position={shoePosition} rotation={[0, -0.2, 0]}>
        <RoundedBox args={[0.57, 0.29, 0.86]} radius={0.035} castShadow>
          <meshStandardMaterial color="#3d2721" roughness={0.52} />
        </RoundedBox>
        <Card
          rank=""
          suit=""
          color="#e4cda8"
          position={[0, 0.15, 0.045]}
          scale={0.4}
        />
      </group>
      <group position={[-1.1, 0.03, -2.14]}>
        <RoundedBox args={[0.78, 0.07, 0.43]} radius={0.035} castShadow>
          <meshStandardMaterial color="#382c23" />
        </RoundedBox>
        <Chips amount={58} position={[-0.19, 0.03, 0]} />
        <Chips amount={12} position={[0.17, 0.03, 0]} />
      </group>
      <RoundedBox
        position={[1.85, 0.034, -1.74]}
        args={[0.47, 0.068, 0.65]}
        radius={0.033}
        castShadow
      >
        <meshStandardMaterial color="#3b2b21" roughness={0.75} />
      </RoundedBox>
    </>
  );
}

export function BlackjackTable({
  game,
  playerId,
  labelLayer,
}: {
  game: BlackjackView;
  playerId: string | undefined;
  labelLayer: RefObject<HTMLDivElement | null>;
}) {
  const narrow = useThree(({ size }) => size.width <= 600);
  const previous = useRef<BlackjackView | null>(null);
  const { dealer, players, round, standings, turn } = game;
  const animate =
    !!previous.current &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const firstDeal =
    previous.current?.phase === "betting" && previous.current.round === round;
  const openingStride = firstDeal ? players.length + 1 : 0;

  useEffect(() => {
    previous.current = game;
  }, [game]);

  const ownIndex = players.findIndex(({ id }) => id === playerId);
  const marks = dealer.filter((card) => card !== null);
  const dealerScore = marks.length ? blackjackTotal(marks).total : null;
  return (
    <>
      <SeatCamera angle={seatAngles[ownIndex] ?? 0} />
      <DealerPieces />
      <group position={[0, 0, -1.68]}>
        <Fan
          cards={dealer}
          scale={0.47}
          animate={animate}
          openingOrder={players.length}
          openingStride={openingStride}
          dealer
        />
        <TableLabel
          portal={labelLayer}
          position={[0, 0.08, -0.62]}
          className="table-dealer-label"
        >
          <strong>Dealer</strong>
          {dealerScore !== null && (
            <span>
              {dealerScore}
              {marks.length < dealer.length && " showing"}
            </span>
          )}
        </TableLabel>
      </group>
      {players.map(({ id, nickname, chips, hands }, index) => {
        const angle = seatAngles[index] ?? 0;
        const active = turn?.playerId === id;
        const bet = hands.reduce((sum, hand) => sum + hand.bet, 0);
        const previousHandCount = previous.current?.players.find(
          (seat) => seat.id === id,
        )?.hands.length;
        const animateHand =
          animate && (firstDeal || previousHandCount === hands.length);
        return (
          <group
            key={id}
            position={[3.07 * Math.sin(angle), 0, 1.91 * Math.cos(angle)]}
            rotation={[0, angle, 0]}
          >
            <Chips amount={chips} position={[0.57, 0, 0.15]} />
            <Chips amount={bet} position={[0.46, 0, -0.62]} />
            <TableLabel
              portal={labelLayer}
              position={[0, 0.1, narrow ? 0.64 : 0.53]}
              active={active}
              className="table-seat-label"
            >
              <strong title={nickname}>
                {nickname}
                {id === playerId && " (you)"}
              </strong>
              <span>
                {chips} chips{bet > 0 && ` · ${bet} bet`}
              </span>
            </TableLabel>
            {hands.map(({ cards, outcome }, handIndex) => {
              const total = cards.length ? blackjackTotal(cards).total : null;
              const currentHand = active && turn.handIndex === handIndex;
              const spacing = Math.min(0.59, 1.46 / hands.length);
              return (
                <group
                  // biome-ignore lint/suspicious/noArrayIndexKey: Blackjack hands occupy fixed slots as seats split.
                  key={handIndex}
                  position={[
                    (handIndex - (hands.length - 1) / 2) * spacing,
                    0,
                    -0.16,
                  ]}
                >
                  <Fan
                    cards={cards}
                    scale={hands.length > 2 ? 0.31 : 0.42}
                    animate={animateHand}
                    openingOrder={index}
                    openingStride={openingStride}
                  />
                  {total !== null && (
                    <TableLabel
                      portal={labelLayer}
                      position={[0, 0.055, narrow ? -0.87 : -0.5]}
                      active={currentHand}
                      className="table-hand-label"
                    >
                      <strong>{total}</strong>
                      {total > 21 ? (
                        <span>Bust</span>
                      ) : (
                        outcome && <span>{outcomeLabels[outcome]}</span>
                      )}
                    </TableLabel>
                  )}
                </group>
              );
            })}
          </group>
        );
      })}
      {standings.length > 0 && (
        <TableLabel
          portal={labelLayer}
          position={[0, 0.24, 0.22]}
          className="table-standings"
        >
          <strong>Final standings</strong>
          <ol>
            {standings.map(({ playerId: id, chips, place }) => (
              <li key={id} value={place}>
                <span>
                  {players.find((player) => player.id === id)?.nickname}
                </span>
                <span>{chips} chips</span>
              </li>
            ))}
          </ol>
        </TableLabel>
      )}
    </>
  );
}
