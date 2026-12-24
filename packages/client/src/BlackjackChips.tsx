import { useFrame } from "@react-three/fiber";
import {
  type BlackjackView,
  type ChipValue,
  chipPieces,
  chipStaggerMs,
  type TableStep,
  transferPieces,
  wagerPieces,
} from "@tabletop-arcade/shared";
import { type RefObject, useRef } from "react";
import { MovingPiece } from "./BlackjackPiece";
import { chipLocation, type Point } from "./blackjackLayout";
import { Chip, chipStackSpacing } from "./TablePieces";

const origin: Point = [0, 0, 0];

const chipColors: Record<ChipValue, { color: string; accent: string }> = {
  5000: { color: "#402f49", accent: "#e9c6fb" },
  1000: { color: "#49765c", accent: "#f5d0a3" },
  500: { color: "#744b79", accent: "#f5d0a3" },
  100: { color: "#537a91", accent: "#f5d0a3" },
  25: { color: "#ce5b4b", accent: "#f5d0a3" },
  5: { color: "#dab075", accent: "#524941" },
  1: { color: "#e8e0cf", accent: "#375869" },
};
const chipScale = 0.48;
export function trayChips(game: BlackjackView): ChipValue[] {
  const collected = game.players.reduce(
    (total, player) =>
      total +
      player.hands.reduce(
        (sum, hand) => sum + (hand.outcome === "loss" ? hand.bet : 0),
        0,
      ),
    0,
  );
  return [25, 5, 1, ...chipPieces(collected)];
}

function chipPose([x, y, z]: Point, index: number) {
  return {
    position: [
      x,
      y + (0.042 + index * chipStackSpacing) * chipScale,
      z,
    ] satisfies Point,
    angle: index * 0.31,
    scale: chipScale,
  };
}

export function Chips({
  values,
  position,
}: {
  values: readonly ChipValue[];
  position: Point;
}) {
  return values.map((value, index) => {
    const pose = chipPose(position, index);
    return (
      <group
        // biome-ignore lint/suspicious/noArrayIndexKey: Each chip is keyed to its layer in this stack.
        key={index}
        position={pose.position}
        rotation={[0, pose.angle, 0]}
        scale={pose.scale}
      >
        <Chip value={value} {...chipColors[value]} />
      </group>
    );
  });
}

export function Wagers({
  game,
  step,
  elapsed,
  labelLayer,
}: {
  game: BlackjackView;
  step?: TableStep;
  elapsed: RefObject<number>;
  labelLayer: RefObject<HTMLDivElement | null>;
}) {
  const { before = game, after = game, transfers = [] } = step ?? {};
  const split = step?.kind === "split" ? step.after.change : null;
  let chipCount = 0;
  let received = 0;
  const trayBase = trayChips(before).length;
  const flights = transfers.flatMap((move) => {
    const { hand, from, to } = move;
    const values = transferPieces(move, before);
    const beforePlayer = before.players.find(({ id }) => id === hand.playerId);
    const afterPlayer = after.players.find(({ id }) => id === hand.playerId);
    const priorBet = beforePlayer?.hands[hand.handIndex]?.bet ?? 0;
    const startBase = {
      stack: chipPieces(afterPlayer?.chips ?? 0).length,
      wager: 0,
      tray: trayBase,
    }[from];
    const endBase = {
      stack: chipPieces(beforePlayer?.chips ?? 0).length + received,
      wager: split ? 0 : chipPieces(priorBet).length,
      tray: trayBase,
    }[to];
    if (to === "stack") received += values.length;
    const start = chipLocation(before, hand, from);
    const end = chipLocation(after, hand, to);
    return values.map((value, index) => ({
      key: `${hand.playerId}:${hand.handIndex}:${from}:${index}`,
      value,
      from: chipPose(start, startBase + values.length - 1 - index),
      to: chipPose(end, endBase + index),
      delay: chipCount++ * chipStaggerMs,
    }));
  });
  const flightTime =
    (step?.duration ?? 1) - Math.max(0, flights.length - 1) * chipStaggerMs;
  const lastCounts = useRef("");
  useFrame(() => {
    const layer = labelLayer.current;
    if (!layer) return;
    const launched = flights.filter(
      ({ delay }) => delay <= elapsed.current,
    ).length;
    const landed = flights.filter(
      ({ delay }) => delay + flightTime <= elapsed.current,
    ).length;
    const counts = `${launched}/${landed}`;
    if (counts === lastCounts.current) return;
    lastCounts.current = counts;
    layer.dataset.chipFlights = counts;
  });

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
                values={
                  hand.outcome
                    ? []
                    : wagerPieces(
                        hand.bet - arriving,
                        hand.doubled && !arriving,
                      )
                }
                position={origin}
              />
            </MovingPiece>
          );
        }),
      )}
      {flights.map(({ key, from, to, value, delay }) => (
        <MovingPiece
          key={key}
          elapsed={elapsed}
          duration={flightTime}
          delay={delay}
          from={from}
          to={to}
          lift={0.095}
          spin={0.8}
        >
          <Chip value={value} {...chipColors[value]} />
        </MovingPiece>
      ))}
    </>
  );
}
