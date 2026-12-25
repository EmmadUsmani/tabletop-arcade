import {
  type AirHockeyRoomSnapshot,
  otherAirHockeySeat,
} from "@tabletop-arcade/shared";
import { useEffect, useSyncExternalStore } from "react";
import type { HockeyScene } from "../scenes/HockeyScene";
import type { RoomAction } from "../useRooms";
import { Terminus } from "./Carriage";
import { Pin, useTheatre } from "./kit";

export function HockeyHud({
  room,
  playerId,
  act,
  disabled,
  scene,
}: {
  room: AirHockeyRoomSnapshot;
  playerId: string;
  act: (intent: RoomAction) => void;
  disabled: boolean;
  scene: HockeyScene;
}) {
  useSyncExternalStore(scene.subscribe, scene.snapshot);
  const theatre = useTheatre();
  const game = room.airHockey;
  const active = scene.active;
  useEffect(() => {
    theatre.canvas.parentElement?.setAttribute(
      "data-cursor",
      active ? "none" : "",
    );
    return () => theatre.canvas.parentElement?.removeAttribute("data-cursor");
  }, [active, theatre]);
  if (!game) return null;
  const { frame } = game;
  const seat = scene.seatIndex;
  const rival = otherAirHockeySeat(seat);
  const them = game.seats[rival].nickname;
  const finished = frame.winner !== null;
  let caption = "";
  if (scene.paused) caption = "Paused while a player reconnects";
  else if (frame.serveTicks > 0)
    caption =
      frame.lastGoal === null
        ? "Face-off"
        : frame.lastGoal === seat
          ? "You score"
          : `${them} scores`;
  else if (room.debugAutoplay) caption = "Both mallets on CPU";
  else if (frame.score[0] + frame.score[1] === 0)
    caption = "Your mallet follows the mouse. Click to smash.";
  else if (Math.max(...frame.score) === 6 && Math.min(...frame.score) === 6)
    caption = "Next goal wins";
  return (
    <>
      <Pin name="score-you" className="score-pin">
        <span>You</span>
      </Pin>
      <Pin name="score-them" className="score-pin">
        <span>{them}</span>
      </Pin>
      <p className="sr-only" aria-live="polite" data-testid="score">
        You {frame.score[seat]}, {them} {frame.score[rival]}
      </p>
      {!finished && caption && (
        <section className="bar" aria-label="Match">
          <p className="caption" role="status" data-loud={frame.serveTicks > 0}>
            {caption}
          </p>
        </section>
      )}
      {finished && (
        <Terminus
          room={room}
          playerId={playerId}
          act={act}
          disabled={disabled}
          title={frame.winner === seat ? "You win" : `${them} wins`}
          rows={([seat, rival] as const)
            .map((index) => ({
              id: game.seats[index].id,
              name: game.seats[index].nickname,
              score: `${frame.score[index]}`,
              place: frame.winner === index ? 1 : 2,
            }))
            .sort((a, b) => a.place - b.place)}
        />
      )}
    </>
  );
}
