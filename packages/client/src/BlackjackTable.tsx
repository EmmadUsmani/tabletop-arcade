import { Html, RoundedBox, useCursor } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type BlackjackOutcome,
  type BlackjackView,
  blackjackTotal,
  cpuPersonalityLabels,
  openingCardFlightMs,
  openingCardStaggerMs,
  type RoomPlayer,
  type TableStep,
} from "@tabletop-arcade/shared";
import {
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type Group, MathUtils, type Object3D, PerspectiveCamera } from "three";
import {
  cardLayout,
  chipLocation,
  dealerPosition,
  discardPosition,
  handOffset,
  type Point,
  seatAngles,
  seatPosition,
  shoePosition,
  sourceCardKey,
  stackPosition,
  trayPosition,
} from "./blackjackLayout";
import type { BlackjackUpdates } from "./blackjackUpdates";
import { cardSymbols } from "./cardSymbols";
import { Card, ChipStack, chipStackSpacing } from "./TablePieces";
import { useBlackjackPlayback } from "./useBlackjackPlayback";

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
  cue,
}: {
  children: ReactNode;
  position: Point;
  portal: RefObject<HTMLDivElement | null>;
  active?: boolean;
  className?: string;
  cue?: string;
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
        data-cue={!!cue}
      >
        {children}
      </div>
    </Html>
  );
}

const origin: Point = [0, 0, 0];

function SceneAction({
  action,
  accepts = () => true,
  children,
}: {
  action?: () => void;
  accepts?: (object: Object3D) => boolean;
  children: ReactNode;
}) {
  const canvas = useThree(({ gl }) => gl.domElement);
  const [hovered, setHovered] = useState(false);
  const enabled = !!action;
  useCursor(enabled && hovered, "pointer", "", canvas);
  useLayoutEffect(() => {
    if (!enabled) setHovered(false);
  }, [enabled]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: This is a 3D object. Its action is available in the HUD.
    <group
      onPointerMove={
        action &&
        ((event) => {
          event.stopPropagation();
          setHovered(accepts(event.object));
        })
      }
      onPointerOut={action && (() => setHovered(false))}
      onClick={
        action &&
        ((event) => {
          event.stopPropagation();
          if (event.delta <= 5 && accepts(event.object)) action();
        })
      }
    >
      {children}
    </group>
  );
}

type Pose = { position: Point; angle?: number; flip?: number; scale?: number };

function MovingPiece({
  children,
  from,
  to,
  elapsed,
  duration,
  delay = 0,
  lift = 0,
  deal = false,
  hitTarget = false,
}: {
  children: ReactNode;
  from?: Pose;
  to: Pose;
  elapsed: RefObject<number>;
  duration: number;
  delay?: number;
  lift?: number;
  deal?: boolean;
  hitTarget?: boolean;
}) {
  const group = useRef<Group>(null);

  function place(time: number) {
    const object = group.current;
    if (!object) return;
    const start = from ?? to;
    const progress = from
      ? MathUtils.clamp((time - delay) / duration, 0, 1)
      : 1;
    const eased = 1 - (1 - progress) ** 2;
    object.visible = !deal || time >= delay;
    object.position.set(
      MathUtils.lerp(start.position[0], to.position[0], eased),
      MathUtils.lerp(start.position[1], to.position[1], eased) +
        Math.sin(Math.PI * progress) * lift,
      MathUtils.lerp(start.position[2], to.position[2], eased),
    );
    const turn = deal ? MathUtils.smoothstep(progress, 0.48, 1) : eased;
    object.rotation.set(
      0,
      MathUtils.lerp(start.angle ?? 0, to.angle ?? 0, eased),
      MathUtils.lerp(start.flip ?? 0, to.flip ?? 0, turn),
      "YXZ",
    );
    object.scale.setScalar(
      MathUtils.lerp(start.scale ?? 1, to.scale ?? 1, eased),
    );
  }

  useLayoutEffect(() => place(elapsed.current));
  useFrame(() => {
    if (from) place(elapsed.current);
  });

  return (
    <group ref={group} userData={{ hitTarget }}>
      {children}
    </group>
  );
}

function isHitTarget(object: Object3D) {
  for (let piece: Object3D | null = object; piece; piece = piece.parent) {
    if (piece.userData.hitTarget === true) return true;
  }
  return false;
}

function TableCards({
  game,
  step,
  elapsed,
  onHit,
}: {
  game: BlackjackView;
  step?: TableStep;
  elapsed: RefObject<number>;
  onHit?: () => void;
}) {
  const previous = new Map(
    (step ? cardLayout(step.before) : []).map((card) => [card.key, card]),
  );
  const discarding = step?.kind === "discard";
  const cards = discarding
    ? [...previous.values()]
    : game.phase === "round_over" || game.phase === "clearing"
      ? []
      : cardLayout(game);
  if (step?.kind === "deal") cards.sort((a, b) => a.index - b.index);

  const pieces = cards.map((pose, order) => {
    const earlier = step && previous.get(sourceCardKey(pose, step));
    const dealt = !!step && !earlier;
    const revealed = earlier?.card === null && !!pose.card;
    const red = pose.card?.suit === "hearts" || pose.card?.suit === "diamonds";
    const moving = step?.duration ?? 1;
    const duration = discarding
      ? 310
      : step?.kind === "deal"
        ? openingCardFlightMs
        : moving;
    const delay = discarding
      ? (order * (moving - duration)) / Math.max(1, cards.length - 1)
      : step?.kind === "deal"
        ? order * openingCardStaggerMs
        : 0;

    const to = discarding
      ? {
          position: [
            discardPosition[0],
            discardPosition[1] + Math.min(order, 10) * 0.005,
            discardPosition[2],
          ] satisfies Point,
          scale: 0.35,
          flip: pose.card ? Math.PI : 0,
        }
      : pose;
    const from = discarding
      ? pose
      : earlier
        ? { ...earlier, flip: revealed ? Math.PI : 0 }
        : dealt
          ? {
              position: shoePosition,
              scale: 0.35,
              flip: pose.card ? Math.PI : 0,
            }
          : undefined;

    return (
      <MovingPiece
        key={pose.key}
        from={from}
        to={to}
        duration={duration}
        delay={delay}
        elapsed={elapsed}
        lift={discarding ? 0.09 : dealt ? 0.37 : revealed ? 0.17 : 0}
        deal={dealt}
        hitTarget={
          !!onHit &&
          pose.hand !== "dealer" &&
          pose.hand.playerId === game.turn?.playerId &&
          pose.hand.handIndex === game.turn.handIndex
        }
      >
        <Card
          rank={pose.card?.rank ?? ""}
          suit={pose.card ? cardSymbols[pose.card.suit] : ""}
          color={red ? "#a73832" : "#20231e"}
          position={origin}
          flippable
        />
      </MovingPiece>
    );
  });
  // Raycast every card so a nearer card from another hand can block a hit.
  return (
    <SceneAction action={onHit} accepts={isHitTarget}>
      {pieces}
    </SceneAction>
  );
}

const chipDenominations = [
  { value: 100, color: "#537a91", accent: "#f5d0a3" },
  { value: 25, color: "#ce5b4b", accent: "#f5d0a3" },
  { value: 5, color: "#dab075", accent: "#524941" },
  { value: 1, color: "#e8e0cf", accent: "#375869" },
];

function Chips({ amount, position }: { amount: number; position: Point }) {
  if (amount <= 0) return null;
  let remaining = amount;
  let height = 0;
  return (
    <group position={position} scale={0.48}>
      {chipDenominations.map(({ value, color, accent }) => {
        const count = Math.min(5, Math.floor(remaining / value));
        remaining %= value;
        if (count === 0) return null;
        const bottom = height;
        height += count * chipStackSpacing;
        return (
          <ChipStack
            key={value}
            position={[0, bottom, 0]}
            count={count}
            color={color}
            accent={accent}
            detailed={false}
          />
        );
      })}
    </group>
  );
}

function BetStack({ amount, onBet }: { amount: number; onBet?: () => void }) {
  return (
    <SceneAction action={onBet}>
      <group position={stackPosition}>
        <Chips amount={amount} position={origin} />
        {onBet && (
          <group position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh scale={[1, 1.18, 1]}>
              <circleGeometry args={[0.29, 40]} />
              <meshBasicMaterial color="#2a644c" />
            </mesh>
            <mesh position={[0, 0, 0.001]} scale={[1, 1.18, 1]}>
              <ringGeometry args={[0.266, 0.29, 40]} />
              <meshBasicMaterial color="#f2c68a" />
            </mesh>
          </group>
        )}
      </group>
    </SceneAction>
  );
}

function DealerPieces({ discarded }: { discarded: boolean }) {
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
      <group position={[trayPosition[0], 0.03, trayPosition[2]]}>
        <RoundedBox args={[0.78, 0.07, 0.43]} radius={0.035} castShadow>
          <meshStandardMaterial color="#382c23" />
        </RoundedBox>
        <Chips amount={50} position={[-0.19, 0.03, 0]} />
        <Chips amount={1} position={[0.17, 0.03, 0]} />
      </group>
      <RoundedBox
        position={[discardPosition[0], 0.034, discardPosition[2]]}
        args={[0.47, 0.068, 0.65]}
        radius={0.033}
        castShadow
      >
        <meshStandardMaterial color="#3b2b21" roughness={0.75} />
      </RoundedBox>
      {discarded && (
        <Card
          rank=""
          suit=""
          color="#dfcfab"
          position={discardPosition}
          scale={0.35}
        />
      )}
    </>
  );
}

function Wagers({
  game,
  step,
  elapsed,
}: {
  game: BlackjackView;
  step?: TableStep;
  elapsed: RefObject<number>;
}) {
  const { before = game, after = game, transfers = [] } = step ?? {};
  const split = step?.kind === "split" ? step.after.change : null;
  return (
    <>
      {after.players.flatMap((player) =>
        player.hands.map((hand, handIndex) => {
          const location = { playerId: player.id, handIndex };
          const arriving = transfers
            .filter(
              (move) =>
                move.to === "wager" &&
                move.hand.playerId === player.id &&
                move.hand.handIndex === handIndex,
            )
            .reduce((sum, move) => sum + move.amount, 0);
          const priorIndex =
            split?.type === "action" &&
            split.playerId === player.id &&
            handIndex > split.handIndex
              ? handIndex - 1
              : handIndex;
          return (
            <MovingPiece
              // biome-ignore lint/suspicious/noArrayIndexKey: Each bet uses its hand slot on the felt.
              key={`${player.id}:${handIndex}`}
              elapsed={elapsed}
              duration={step?.duration ?? 1}
              from={
                split
                  ? {
                      position: chipLocation(
                        before,
                        { ...location, handIndex: priorIndex },
                        "wager",
                      ),
                    }
                  : undefined
              }
              to={{ position: chipLocation(after, location, "wager") }}
            >
              <Chips
                amount={hand.outcome ? 0 : hand.bet - arriving}
                position={origin}
              />
            </MovingPiece>
          );
        }),
      )}
      {transfers.map((move) => (
        <MovingPiece
          key={`${move.hand.playerId}:${move.hand.handIndex}:${move.from}`}
          elapsed={elapsed}
          duration={step?.duration ?? 1}
          from={{ position: chipLocation(before, move.hand, move.from) }}
          to={{ position: chipLocation(after, move.hand, move.to) }}
          lift={0.055}
        >
          <Chips amount={move.amount} position={origin} />
        </MovingPiece>
      ))}
    </>
  );
}

export function BlackjackTable({
  updates,
  playerId,
  roomPlayers,
  labelLayer,
  onBet,
  onHit,
}: {
  updates: BlackjackUpdates;
  playerId: string | undefined;
  roomPlayers: RoomPlayer[];
  labelLayer: RefObject<HTMLDivElement | null>;
  onBet?: () => void;
  onHit?: () => void;
}) {
  const narrow = useThree(({ size }) => size.width <= 600);
  const { view, step, elapsed } = useBlackjackPlayback(updates);
  const shown = step?.before ?? view;
  const { dealer, players, standings, turn } = shown;
  const ownIndex = players.findIndex(({ id }) => id === playerId);
  const live = updates.current;
  const betAction =
    shown.phase === "betting" && shown.round === live.round ? onBet : undefined;
  const hitAction =
    !step && view.revision === live.revision && turn?.playerId === playerId
      ? onHit
      : undefined;
  const marks = dealer.filter((card) => card !== null);
  const dealerScore = marks.length ? blackjackTotal(marks).total : null;
  const dealerCue = step?.cues.find(({ hand }) => hand === "dealer")?.label;
  const stepNumber = useRef(0);

  useLayoutEffect(() => {
    const layer = labelLayer.current;
    if (!layer) return;
    layer.dataset.tableMotion = step?.kind ?? "idle";
    layer.dataset.tableStep = String(++stepNumber.current);
  }, [labelLayer, step]);

  return (
    <>
      <SeatCamera angle={seatAngles[ownIndex] ?? 0} />
      <DealerPieces
        discarded={
          shown.round > 1 ||
          shown.phase === "clearing" ||
          shown.phase === "round_over" ||
          shown.phase === "finished"
        }
      />
      <TableCards game={view} step={step} elapsed={elapsed} onHit={hitAction} />
      <Wagers game={view} step={step} elapsed={elapsed} />
      <group position={dealerPosition}>
        <TableLabel
          portal={labelLayer}
          position={[0, 0.08, -0.62]}
          className="table-dealer-label"
          cue={dealerCue}
        >
          <strong>Dealer</strong>
          {dealerCue && (
            <span key={dealerCue} className="table-action-cue">
              {dealerCue}
            </span>
          )}
          {dealerScore !== null && (
            <span>
              {dealerScore}
              {marks.length < dealer.length && " showing"}
            </span>
          )}
        </TableLabel>
      </group>
      {players.map(({ id, nickname, chips, hands }, index) => {
        const seat = roomPlayers.find((player) => player.id === id);
        const angle = seatAngles[index] ?? 0;
        const active = turn?.playerId === id;
        const narrowSplit = narrow && hands.length > 1;
        const bet = hands.reduce((sum, hand) => sum + hand.bet, 0);
        const stack = step?.transfers.some(
          (move) => move.from === "stack" && move.hand.playerId === id,
        )
          ? (view.players.find((player) => player.id === id)?.chips ?? chips)
          : chips;
        return (
          <group
            key={id}
            position={seatPosition(angle)}
            rotation={[0, angle, 0]}
          >
            {id === playerId ? (
              <BetStack amount={stack} onBet={betAction} />
            ) : (
              <Chips amount={stack} position={stackPosition} />
            )}
            <TableLabel
              portal={labelLayer}
              position={[0, 0.1, narrow ? 0.64 : 0.53]}
              active={active || shown.bettingPlayerId === id}
              className="table-seat-label"
            >
              <div className="table-seat-name">
                <strong title={nickname}>
                  {nickname}
                  {id === playerId && " (you)"}
                </strong>
                {seat?.kind === "cpu" && (
                  <span>{cpuPersonalityLabels[seat.personality]}</span>
                )}
              </div>
              <span>
                {chips} chips{bet > 0 && ` · ${bet} bet`}
              </span>
            </TableLabel>
            {hands.map(({ cards, outcome }, handIndex) => {
              if (!cards.length) return null;
              const total = blackjackTotal(cards).total;
              const currentHand = active && turn.handIndex === handIndex;
              const cue = step?.cues.find(
                ({ hand }) =>
                  hand !== "dealer" &&
                  hand.playerId === id &&
                  hand.handIndex === handIndex,
              )?.label;
              const natural =
                hands.length === 1 && cards.length === 2 && total === 21;
              const result =
                total > 21
                  ? "Bust"
                  : outcome
                    ? outcomeLabels[outcome]
                    : natural
                      ? "Blackjack"
                      : null;
              return (
                <TableLabel
                  // biome-ignore lint/suspicious/noArrayIndexKey: Labels follow each hand's slot on the felt.
                  key={handIndex}
                  portal={labelLayer}
                  position={[
                    handOffset(handIndex, hands.length),
                    // Stagger totals when three or four hands share a narrow seat.
                    narrow && hands.length > 2 && handIndex % 2 === 1
                      ? 1.03
                      : 0.055,
                    narrow ? -1.03 : -0.66,
                  ]}
                  active={currentHand}
                  className={
                    narrowSplit
                      ? "table-hand-label table-split-hand-label"
                      : "table-hand-label"
                  }
                  cue={cue}
                >
                  <strong>{total}</strong>
                  {cue ? (
                    <span key={cue} className="table-action-cue">
                      {cue}
                    </span>
                  ) : (
                    result && <span>{result}</span>
                  )}
                </TableLabel>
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
