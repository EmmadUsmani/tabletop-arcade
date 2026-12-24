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
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  CylinderGeometry,
  MathUtils,
  type Object3D,
  PerspectiveCamera,
  Vector3,
} from "three";
import { BlackjackCardPile } from "./BlackjackCardPile";
import { Chips, trayChips, Wagers } from "./BlackjackChips";
import { MovingPiece } from "./BlackjackPiece";
import { blackjackFloor } from "./BlackjackSurface";
import {
  atSeat,
  cardLayout,
  dealerPosition,
  discardCardDelay,
  discardCardFlightMs,
  discardPosition,
  handOffset,
  type Point,
  pawnPosition,
  pieceSpot,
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
import { Burst, type BurstHandle } from "./design/Burst";
import { hats, type Mood, Pawn, useLife, vinyl } from "./design/Pawn";
import { pieceColor, pieceColors } from "./design/palette";
import { useArrival } from "./design/StagedCamera";
import { SoftShadow } from "./design/World";
import { Card } from "./TablePieces";
import { useBlackjackPlayback } from "./useBlackjackPlayback";

const outcomeLabels: Record<BlackjackOutcome, string> = {
  blackjack: "Blackjack",
  win: "Win",
  push: "Push",
  loss: "Loss",
};

export type SeatFocus = "table" | "hand" | "dealer";

// How far each beat leans in from the seat's framing, and where it looks.
const focusPoses: Record<
  SeatFocus,
  { lean: number; seat: number; dealer: number; look: number }
> = {
  table: { lean: 0, seat: 0, dealer: 0, look: 0 },
  hand: { lean: 0.09, seat: 0.7, dealer: 0, look: 0.05 },
  dealer: { lean: 0.15, seat: 0, dealer: 0.5, look: 0.13 },
};

/** Sits you down at your seat, then leans toward whatever matters. */
export function SeatCamera({
  angle,
  focus = "table",
}: {
  angle: number;
  focus?: SeatFocus;
}) {
  const { camera, invalidate } = useThree();
  const { width, height } = useThree(({ size }) => size);
  const [still] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [base] = useState(() => ({
    position: new Vector3(),
    look: new Vector3(),
    point: new Vector3(),
    target: new Vector3(),
    fov: 37,
    offset: 0,
  }));
  const arrival = useArrival(1.4);
  const pose = useRef({
    lean: 0,
    seat: 0,
    dealer: 0,
    look: 0,
  });

  function apply() {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { lean, seat, dealer, look } = pose.current;
    const [seatX, , seatZ] = seatPosition(angle);
    const [dealerX, , dealerZ] = dealerPosition;
    base.point.set(
      seatX * seat + dealerX * dealer,
      0,
      seatZ * seat + dealerZ * dealer,
    );
    camera.position.copy(base.position).lerp(base.point, lean);
    base.target.set(0, 0, 0).lerp(base.point, look * 1.6);
    camera.lookAt(base.target);
    camera.updateMatrixWorld();
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: The arrival helper reads refs only.
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    arrival.begin((camera) => {
      camera.position.set(9, 11, 17);
      camera.lookAt(0, 0, 0);
      camera.fov = 34;
      camera.clearViewOffset();
    });
    positionBlackjackCamera(camera, angle, width, height);
    base.position.copy(camera.position);
    base.fov = camera.fov;
    base.offset = camera.view?.offsetY ?? 0;
    apply();
    arrival.blend(0);
    invalidate();
  }, [angle, camera, height, width]);

  useFrame((_, delta) => {
    if (still) return;
    const goal = focusPoses[focus];
    const current = pose.current;
    const step = Math.min(delta, 0.05);
    camera.position.copy(base.position);
    if (camera instanceof PerspectiveCamera) {
      camera.fov = base.fov;
      camera.setViewOffset(width, height, 0, base.offset, width, height);
    }
    const gap =
      Math.abs(goal.lean - current.lean) +
      Math.abs(goal.seat - current.seat) * 0.1 +
      Math.abs(goal.dealer - current.dealer) * 0.1;
    const settled = gap < 0.0006;
    for (const key of ["lean", "seat", "dealer", "look"] as const)
      current[key] = MathUtils.damp(current[key], goal[key], 3.4, step);
    apply();
    if (arrival.blend(delta) || !settled) invalidate();
  });
  return null;
}

function TableLabel({
  children,
  position,
  portal,
  active = false,
  className = "",
  cue,
  result,
}: {
  children: ReactNode;
  position: Point;
  portal: RefObject<HTMLDivElement | null>;
  active?: boolean;
  className?: string;
  cue?: string;
  result?: string;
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
        data-result={result}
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
        lift={discarding ? 0.3 : dealt ? 0.85 : revealed ? 0.55 : 0}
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
          rank={pose.card?.rank}
          suit={pose.card?.suit}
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
            <mesh>
              <circleGeometry args={[0.36, 40]} />
              <meshBasicMaterial color="#5a42bf" />
            </mesh>
            <mesh position={[0, 0, 0.001]}>
              <ringGeometry args={[0.29, 0.36, 40]} />
              <meshBasicMaterial color="#ffd23f" toneMapped={false} />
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
          position={[0, 0.01, 0]}
          args={[0.74, 0.09, 0.94]}
          radius={0.04}
          material={vinyl("#ffd23f", 0.4)}
          castShadow
        />
        {[-0.32, 0.32].map((x) => (
          <RoundedBox
            key={x}
            position={[x, 0.2, -0.05]}
            args={[0.1, 0.42, 0.84]}
            radius={0.045}
            material={vinyl("#ffd23f", 0.4)}
            castShadow
          />
        ))}
        <RoundedBox
          position={[0, 0.27, -0.44]}
          args={[0.74, 0.56, 0.1]}
          radius={0.045}
          material={vinyl("#ffb31f", 0.4)}
          castShadow
        />
      </group>
      <BlackjackCardPile
        pile="shoe"
        countAt={shoeCount}
        elapsed={elapsed}
        labelLayer={labelLayer}
      />
      <group position={[trayPosition[0], 0.03, trayPosition[2]]}>
        <RoundedBox
          args={[1.4, 0.09, 0.52]}
          radius={0.042}
          material={vinyl("#ff8ac4", 0.4)}
          castShadow
        />
        <Chips values={[100, 25, 25]} position={[-0.44, 0.04, 0]} />
        <Chips
          values={trayChips(step?.before ?? view)}
          position={[0, trayPosition[1] - 0.03, 0]}
        />
        <Chips values={[5, 1, 1, 1]} position={[0.44, 0.04, 0]} />
      </group>
      <RoundedBox
        position={[discardPosition[0], 0.034, discardPosition[2]]}
        args={[0.7, 0.068, 0.92]}
        radius={0.033}
        material={vinyl("#ff8ac4", 0.4)}
        castShadow
      />
      <BlackjackCardPile
        pile="discard"
        countAt={discardCount}
        elapsed={elapsed}
        labelLayer={labelLayer}
      />
    </>
  );
}

const stool = new CylinderGeometry(0.98, 1.12, 0.62, 48);

/** A player's piece on its stool, just outside the rail. */
export function SeatedPawn({
  seat,
  angle,
  mood = "idle",
  gaze,
}: {
  seat: number;
  angle: number;
  mood?: Mood;
  gaze?: RefObject<Vector3>;
}) {
  const [x, , z] = pawnPosition(angle);
  return (
    <group position={[x, blackjackFloor, z]}>
      <SoftShadow
        position={[0.15, 0.04, 0.1]}
        size={[3.6, 3.4]}
        color="#a01528"
        opacity={0.5}
      />
      <mesh
        geometry={stool}
        material={vinyl("#fff3ea", 0.4)}
        position={[0, 0.31, 0]}
      />
      <Pawn
        color={pieceColor(seat)}
        hat={hats[seat % hats.length]}
        hatColor={seat % 2 ? "#ffffff" : "#1f1140"}
        mood={mood}
        gaze={gaze}
        position={[0, 0.62, 0]}
        facing={Math.atan2(-x, -z)}
        scale={2.55}
        phase={seat}
      />
    </group>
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
  const burst = useRef<BurstHandle>(null);
  const gaze = useRef(new Vector3());
  const activeIndex = players.findIndex(({ id }) => id === turn?.playerId);
  const dealerActing =
    step?.kind.startsWith("dealer") ||
    step?.kind === "reveal" ||
    shown.phase === "dealer";
  useLife(true);

  useLayoutEffect(() => {
    if (dealerActing || activeIndex < 0)
      gaze.current.set(dealerPosition[0], 0.3, dealerPosition[2]);
    else
      gaze.current.set(...atSeat([0, 0.2, -0.2], seatAngles[activeIndex] ?? 0));
  }, [activeIndex, dealerActing]);

  // Throw something for the moments people cheer or groan at.
  useLayoutEffect(() => {
    for (const { hand, label } of step?.cues ?? []) {
      if (hand === "dealer") {
        if (label === "Bust")
          burst.current?.ring(
            [0, 0.05, dealerPosition[2]],
            "#ff5d47",
            2.4,
            0.7,
          );
        continue;
      }
      const index = step?.after.players.findIndex(
        ({ id }) => id === hand.playerId,
      );
      const seatAngle = seatAngles[index ?? 0] ?? 0;
      const at = atSeat([0, 0.12, -0.2], seatAngle);
      const own = hand.playerId === playerId;
      if (label === "Blackjack") {
        burst.current?.pop(at, pieceColors, {
          count: own ? 90 : 36,
          speed: own ? 1.35 : 0.9,
        });
        burst.current?.ring(
          [at[0], 0.05, at[2]],
          "#ffd23f",
          own ? 3.4 : 1.7,
          0.8,
        );
      } else if (label === "Win") {
        burst.current?.pop(at, ["#ffd23f", "#ffffff", pieceColor(index ?? 0)], {
          count: own ? 46 : 14,
          speed: own ? 1.05 : 0.65,
        });
        burst.current?.ring(
          [at[0], 0.05, at[2]],
          "#ffffff",
          own ? 2.2 : 1.2,
          0.6,
        );
      } else if (label === "Bust" && own) {
        burst.current?.ring([at[0], 0.05, at[2]], "#ff5d47", 1.9, 0.6);
      }
    }
  }, [playerId, step]);

  const champion = standings.find(({ place }) => place === 1)?.playerId;
  const championAngle =
    seatAngles[players.findIndex(({ id }) => id === champion)] ?? 0;
  useEffect(() => {
    if (!champion) return;
    const at = atSeat(pieceSpot(championAngle, 1), championAngle);
    const timers = [300, 1100, 2000].map((delay) =>
      window.setTimeout(() => {
        burst.current?.pop(at, pieceColors, { count: 60, speed: 1.2 });
        burst.current?.ring([at[0], 0.05, at[2]], "#ffd23f", 2, 0.7);
      }, delay),
    );
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [champion, championAngle]);

  const focus: SeatFocus =
    dealerActing || step?.cues.some(({ hand }) => hand === "dealer")
      ? "dealer"
      : turn?.playerId === playerId
        ? "hand"
        : "table";

  function moodOf(id: string): Mood {
    const outcomes = view.players
      .find((player) => player.id === id)
      ?.hands.map(({ cards, outcome }) =>
        outcome === "win" || outcome === "blackjack"
          ? 1
          : outcome === "loss" ||
              (cards.length && blackjackTotal(cards).total > 21)
            ? -1
            : 0,
      );
    const score = outcomes?.reduce<number>((sum, value) => sum + value, 0) ?? 0;
    if (standings.length)
      return standings.some(
        ({ playerId: winner, place }) => winner === id && place === 1,
      )
        ? "happy"
        : "idle";
    if (score > 0) return "happy";
    if (score < 0) return "sad";
    return turn?.playerId === id || shown.bettingPlayerId === id
      ? "think"
      : "idle";
  }
  const dealerTotal = dealer.every((card) => card !== null) && dealerScore;
  const dealerMood: Mood =
    dealerTotal && dealerTotal > 21 ? "sad" : dealerActing ? "think" : "idle";
  const ownCue = step?.cues.find(
    ({ hand, label }) =>
      hand !== "dealer" &&
      hand.playerId === playerId &&
      ["Blackjack", "Win", "Bust", "Push", "Loss"].includes(label),
  )?.label;
  // The result outlives its animation step, long enough to be read.
  const [callout, setCallout] = useState<string>();
  useEffect(() => {
    if (ownCue) setCallout(ownCue);
  }, [ownCue]);
  useEffect(() => {
    if (!callout) return;
    const timer = window.setTimeout(() => setCallout(undefined), 1900);
    return () => window.clearTimeout(timer);
  }, [callout]);

  useLayoutEffect(() => {
    const layer = labelLayer.current;
    if (!layer) return;
    layer.dataset.tableMotion = step?.kind ?? "idle";
    layer.dataset.tableStep = String(++stepNumber.current);
  }, [labelLayer, step]);

  return (
    <>
      <SeatCamera angle={seatAngles[ownIndex] ?? 0} focus={focus} />
      <Burst ref={burst} />
      <Pawn
        color="#ffffff"
        hat="dealer"
        hatColor="#1f1140"
        mood={dealerMood}
        gaze={gaze}
        position={[0, blackjackFloor + 0.4, -4.7]}
        scale={2.7}
        phase={5}
        shadow="#a01528"
      />
      {players.map(({ id, hands }, index) => {
        const seatAngle = seatAngles[index] ?? 0;
        // Each player's piece stands at their place, clear of the cards.
        const spot = atSeat(pieceSpot(seatAngle, hands.length), seatAngle);
        return (
          <Pawn
            key={id}
            color={pieceColor(index)}
            hat={hats[index % hats.length]}
            hatColor={index % 2 ? "#ffffff" : "#1f1140"}
            mood={moodOf(id)}
            gaze={gaze}
            position={spot}
            facing={Math.atan2(-spot[0] * 0.7, dealerPosition[2] - spot[2])}
            scale={0.84}
            phase={index}
            shadow="#150547"
          />
        );
      })}
      {callout && ownIndex >= 0 && (
        <Html
          portal={labelLayer as RefObject<HTMLDivElement>}
          position={atSeat([0, 0.4, -1.75], seatAngles[ownIndex] ?? 0)}
          center
          zIndexRange={[3, 2]}
        >
          <div className="table-callout" data-cue={callout} aria-hidden="true">
            {callout === "Win"
              ? "Winner!"
              : callout === "Loss"
                ? "Dealer wins"
                : callout === "Blackjack"
                  ? "Blackjack!"
                  : callout}
          </div>
        </Html>
      )}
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
          position={[0, 0.1, -0.86]}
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
              position={
                id === playerId
                  ? [0, 0.05, 0.66]
                  : [0, 0.1, Math.abs(angle) > 1 ? 1.5 : 0.98]
              }
              active={active || shown.bettingPlayerId === id}
              className="table-seat-label"
            >
              <i
                className="piece-dot"
                style={{ "--piece": pieceColor(index) } as CSSProperties}
              />
              <div className="table-seat-name">
                <strong title={nickname}>{nickname}</strong>
                {id === playerId && <span>{" (you)"}</span>}
                {seat?.kind === "cpu" && (
                  <span>{cpuPersonalityLabels[seat.personality]}</span>
                )}
              </div>
              <span className="table-seat-chips">
                <b>{chips}</b> chips{bet > 0 && ` · ${bet} bet`}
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
                    0.055,
                    hands.length > 1 ? -1.16 : -0.92,
                  ]}
                  active={currentHand}
                  className={
                    hands.length > 1
                      ? "table-hand-label table-split-hand-label"
                      : "table-hand-label"
                  }
                  cue={cue}
                  result={result?.toLowerCase()}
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
