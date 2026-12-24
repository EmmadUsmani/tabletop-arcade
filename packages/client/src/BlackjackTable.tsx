import { Html, RoundedBox, useCursor } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type BlackjackOutcome,
  type BlackjackView,
  blackjackTotal,
  chipPieces,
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
import { type Object3D, PerspectiveCamera } from "three";
import { BlackjackCardPile } from "./BlackjackCardPile";
import { Chips, trayChips, Wagers } from "./BlackjackChips";
import { MovingPiece } from "./BlackjackPiece";
import {
  cardLayout,
  dealerPosition,
  discardCardDelay,
  discardCardFlightMs,
  discardPosition,
  handOffset,
  type Point,
  pileCardPose,
  positionBlackjackCamera,
  roomCardThickness,
  seatAngles,
  seatPosition,
  shoePosition,
  sourceCardKey,
  stackPosition,
  trayPosition,
} from "./blackjackLayout";
import type { BlackjackUpdates } from "./blackjackUpdates";
import { cardSymbols } from "./cardSymbols";
import { Card } from "./TablePieces";
import { useBlackjackPlayback } from "./useBlackjackPlayback";

const outcomeLabels: Record<BlackjackOutcome, string> = {
  blackjack: "Blackjack",
  win: "Win",
  push: "Push",
  loss: "Loss",
};

export function SeatCamera({
  angle,
  close = false,
  focusHand = false,
}: {
  angle: number;
  close?: boolean;
  focusHand?: boolean;
}) {
  const { camera, invalidate } = useThree();
  const zoom = useRef(0);
  const zoomTarget = focusHand ? 1 : 0;
  useLayoutEffect(() => {
    if (zoom.current !== zoomTarget) invalidate();
  }, [invalidate, zoomTarget]);
  const { width, height } = useThree(({ size }) => size);
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    positionBlackjackCamera(camera, angle, width, height);
    if (close && width / height > 1.3) {
      camera.position.set(0.54, 5.65, 6.5);
      camera.lookAt(0, 0, 0.38);
      camera.fov = 36;
      camera.setViewOffset(width, height, 0, height * 0.056, width, height);
    }
  }, [angle, camera, height, width, close]);
  useFrame((_, dt) => {
    if (
      !(camera instanceof PerspectiveCamera) ||
      !close ||
      width / height <= 1.3
    )
      return;
    if (zoom.current === zoomTarget && !zoomTarget) return;
    const step = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 1
      : Math.min(0.04, dt) * 1.8;
    zoom.current += Math.min(step, Math.max(-step, zoomTarget - zoom.current));
    const t = zoom.current ** 2 * (3 - 2 * zoom.current);
    camera.position.set(
      0.54 * (1 - t) + Math.sin(angle) * 5 * t,
      5.65 - 2.65 * t,
      6.5 + (Math.cos(angle) * 5.05 - 6.5) * t,
    );
    camera.lookAt(
      3.82 * Math.sin(angle) * t,
      0,
      0.38 + (2.08 * Math.cos(angle) - 0.38) * t,
    );
    camera.fov = 36 - 7 * t;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (zoom.current !== zoomTarget) invalidate();
  }, -1);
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

  let draws = 0;
  const pieces = cards.map((pose, order) => {
    const earlier = step && previous.get(sourceCardKey(pose, step));
    const dealt = !!step && !earlier;
    const revealed = earlier?.card === null && !!pose.card;
    const red = pose.card?.suit === "hearts" || pose.card?.suit === "diamonds";
    const moving = step?.duration ?? 1;
    const duration = discarding
      ? discardCardFlightMs
      : step?.kind === "deal"
        ? openingCardFlightMs
        : moving;
    const delay = discarding
      ? discardCardDelay(order, cards.length, moving)
      : step?.kind === "deal"
        ? order * openingCardStaggerMs
        : 0;

    const to = discarding
      ? {
          ...pileCardPose("discard", step.before.discardedCards + order),
          flip: pose.card ? Math.PI : 0,
        }
      : pose;
    const from = discarding
      ? pose
      : earlier
        ? { ...earlier, flip: revealed ? Math.PI : 0 }
        : dealt
          ? {
              ...pileCardPose("shoe", step.before.shoeCards - ++draws),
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
        hideOnArrival={discarding}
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
          thickness={roomCardThickness}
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

function BetStack({ amount, onBet }: { amount: number; onBet?: () => void }) {
  return (
    <SceneAction action={onBet}>
      <group position={stackPosition}>
        <Chips values={chipPieces(amount)} position={origin} />
        {onBet && (
          <group position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh scale={[1, 1.18, 1]}>
              <circleGeometry args={[0.29, 40]} />
              <meshBasicMaterial color="#d5ad50" transparent opacity={0.16} />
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

function DealerPieces({
  view,
  step,
  elapsed,
  labelLayer,
}: {
  view: BlackjackView;
  step?: TableStep;
  elapsed: RefObject<number>;
  labelLayer: RefObject<HTMLDivElement | null>;
}) {
  const discarding = step?.kind === "discard";
  const discarded = discarding
    ? step.before.discardedCards
    : view.discardedCards;
  const discardFlights = discarding ? cardLayout(step.before).length : 0;
  function shoeCount(time: number) {
    if (step?.kind !== "deal") return view.shoeCards;
    const draws = step.before.shoeCards - view.shoeCards;
    return (
      step.before.shoeCards -
      Math.min(draws, 1 + Math.floor(time / openingCardStaggerMs))
    );
  }
  function discardCount(time: number) {
    if (!discarding) return discarded;
    let count = 0;
    while (
      count < discardFlights &&
      time >=
        discardCardFlightMs +
          discardCardDelay(count, discardFlights, step.duration)
    ) {
      count++;
    }
    return time >= step.duration ? view.discardedCards : discarded + count;
  }
  return (
    <>
      <group position={shoePosition} rotation={[0, -0.2, 0]}>
        <RoundedBox
          position={[0, -0.017, 0]}
          args={[0.53, 0.033, 0.68]}
          radius={0.012}
          castShadow
        >
          <meshStandardMaterial color="#482f27" roughness={0.62} />
        </RoundedBox>
        {[-0.238, 0.238].map((x) => (
          <RoundedBox
            key={x}
            position={[x, 0.056, -0.025]}
            args={[0.039, 0.114, 0.63]}
            radius={0.014}
            castShadow
          >
            <meshStandardMaterial color="#482f27" roughness={0.62} />
          </RoundedBox>
        ))}
      </group>
      <BlackjackCardPile
        pile="shoe"
        countAt={shoeCount}
        elapsed={elapsed}
        labelLayer={labelLayer}
      />
      <group position={[trayPosition[0], 0.03, trayPosition[2]]}>
        <RoundedBox args={[0.96, 0.07, 0.43]} radius={0.035} castShadow>
          <meshStandardMaterial color="#382c23" />
        </RoundedBox>
        <Chips values={[100, 25, 25]} position={[-0.3, 0.034, 0]} />
        <Chips
          values={trayChips(step?.before ?? view)}
          position={[0, trayPosition[1] - 0.03, 0]}
        />
        <Chips values={[5, 1, 1, 1]} position={[0.3, 0.034, 0]} />
      </group>
      <RoundedBox
        position={[discardPosition[0], 0.034, discardPosition[2]]}
        args={[0.47, 0.068, 0.65]}
        radius={0.033}
        castShadow
      >
        <meshStandardMaterial color="#3b2b21" roughness={0.75} />
      </RoundedBox>
      <BlackjackCardPile
        pile="discard"
        countAt={discardCount}
        elapsed={elapsed}
        labelLayer={labelLayer}
      />
    </>
  );
}

export function BlackjackTable({
  director,
  updates,
  playerId,
  roomPlayers,
  labelLayer,
  onBet,
  onHit,
}: {
  director: boolean;
  updates: BlackjackUpdates;
  playerId: string | undefined;
  roomPlayers: RoomPlayer[];
  labelLayer: RefObject<HTMLDivElement | null>;
  onBet?: () => void;
  onHit?: () => void;
}) {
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
  // The DOM portal and the R3F root can commit in either order.
  useFrame(() => {
    const layer = labelLayer.current;
    if (layer && !layer.dataset.tableMotion) {
      layer.dataset.tableMotion = step?.kind ?? "idle";
      layer.dataset.tableStep = String(++stepNumber.current);
    }
  });

  useLayoutEffect(() => {
    const layer = labelLayer.current;
    if (!layer) return;
    layer.dataset.tableMotion = step?.kind ?? "idle";
    layer.dataset.tableStep = String(++stepNumber.current);
  }, [labelLayer, step]);

  return (
    <>
      <SeatCamera
        close={players.length <= 3}
        focusHand={director && ownIndex >= 0 && turn?.playerId === playerId}
        angle={seatAngles[ownIndex] ?? 0}
      />
      <DealerPieces
        view={view}
        step={step}
        elapsed={elapsed}
        labelLayer={labelLayer}
      />
      <TableCards game={view} step={step} elapsed={elapsed} onHit={hitAction} />
      <Wagers
        game={view}
        step={step}
        elapsed={elapsed}
        labelLayer={labelLayer}
      />
      <group position={dealerPosition}>
        <TableLabel
          portal={labelLayer}
          position={[0, 0.55, -0.72]}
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
              <Chips values={chipPieces(stack)} position={stackPosition} />
            )}
            <TableLabel
              portal={labelLayer}
              position={[0, 0.1, 0.59]}
              active={active || shown.bettingPlayerId === id}
              className="table-seat-label"
            >
              <div className="table-seat-name">
                <strong title={nickname}>{nickname}</strong>
                {id === playerId && <span>{" (you)"}</span>}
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
                  position={[handOffset(handIndex, hands.length), 0.055, -0.66]}
                  active={currentHand}
                  className={
                    hands.length > 1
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
