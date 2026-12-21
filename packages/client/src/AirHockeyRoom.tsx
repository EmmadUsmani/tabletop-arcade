import {
  type AirHockeyRoomSnapshot,
  airHockeyStepMs,
  airHockeyTable,
  clampAirHockeyMallet,
  otherAirHockeySeat,
  type Vector2,
} from "@tabletop-arcade/shared";
import { lazy, type PointerEvent, useEffect, useRef } from "react";
import type { AirHockeyUpdates } from "./airHockeyUpdates";
import { RoomView, type RoomViewProps } from "./Rooms";
import { ScenePreview } from "./ScenePreview";

const AirHockeyScene = lazy(() => import("./AirHockeyScene"));
const { width, length } = airHockeyTable;
const rinkPadding = 0.05;

const keyMotion: Record<string, Vector2> = {
  ArrowLeft: { x: -0.045, y: 0 },
  ArrowRight: { x: 0.045, y: 0 },
  ArrowUp: { x: 0, y: -0.045 },
  ArrowDown: { x: 0, y: 0.045 },
};

export function AirHockeyRoom({
  room,
  updates,
  moveMallet,
  ...viewProps
}: Omit<RoomViewProps, "room" | "gameControls"> & {
  room: AirHockeyRoomSnapshot;
  updates: AirHockeyUpdates | null;
  moveMallet: (target: Vector2) => boolean;
}) {
  const game = room.airHockey;
  const frame = game?.frame;
  const seat = game?.seats[1].id === viewProps.playerId ? 1 : 0;
  const opponent = otherAirHockeySeat(seat);
  const paused = room.players.some(({ connected }) => !connected);
  const serving = (frame?.serveTicks ?? 0) > 0;
  const active =
    game &&
    room.status === "playing" &&
    !viewProps.disabled &&
    !paused &&
    !serving;
  const target = useRef<Vector2>(undefined);

  useEffect(() => {
    target.current = undefined;
    if (!active || !updates) return;

    let sent: Vector2 | undefined;
    const timer = setInterval(() => {
      const next = target.current;
      if (next && next !== sent && moveMallet(next)) sent = next;
    }, airHockeyStepMs * 2);
    return () => clearInterval(timer);
  }, [active, moveMallet, updates]);

  function aim(x: number, y: number) {
    const direction = seat === 0 ? 1 : -1;
    target.current = clampAirHockeyMallet(seat, {
      x: x * direction,
      y: y * direction,
    });
  }

  function atPointer(event: PointerEvent<HTMLElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    aim(
      ((event.clientX - bounds.left) / bounds.width - 0.5) *
        (width + 2 * rinkPadding),
      ((event.clientY - bounds.top) / bounds.height - 0.5) *
        (length + 2 * rinkPadding),
    );
  }

  let status = "";
  if (frame?.winner != null) {
    status =
      frame.winner === seat
        ? "You win!"
        : `${game?.seats[opponent].nickname} wins!`;
    if (frame.lastGoal === null) status += " Your opponent left the match.";
  } else if (paused) {
    status = "Match paused while a player reconnects.";
  } else if (serving && frame?.lastGoal != null) {
    status =
      frame.lastGoal === seat
        ? "You scored!"
        : `${game?.seats[opponent].nickname} scored!`;
  }

  return (
    <main className="room-screen air-hockey-screen">
      <figure className="room-scene" aria-label="Air hockey table">
        <div className="air-hockey-stage">
          <section
            className="air-hockey-rink"
            data-active={!!active}
            aria-label="Mallet controls"
            aria-describedby={game ? "air-hockey-instructions" : undefined}
            tabIndex={active ? 0 : undefined}
            onPointerDown={(event) => {
              if (!active || event.button !== 0) return;
              event.currentTarget.focus({ preventScroll: true });
              event.currentTarget.setPointerCapture(event.pointerId);
              atPointer(event);
            }}
            onPointerMove={(event) => {
              if (
                active &&
                event.currentTarget.hasPointerCapture(event.pointerId)
              )
                atPointer(event);
            }}
            onKeyDown={(event) => {
              const offset = keyMotion[event.key];
              if (!active || !updates || !offset) return;
              event.preventDefault();
              const direction = seat === 0 ? 1 : -1;
              const from = target.current ?? updates.latest.mallets[seat];
              aim(from.x * direction + offset.x, from.y * direction + offset.y);
            }}
          >
            <ScenePreview>
              <AirHockeyScene
                seat={seat}
                padding={rinkPadding}
                updates={updates}
                target={target}
                active={!!active}
              />
            </ScenePreview>
          </section>
        </div>
      </figure>
      <RoomView
        room={room}
        {...viewProps}
        gameControls={
          game && (
            <section className="air-hockey-hud" aria-label="Air hockey score">
              <dl className="air-hockey-board" aria-live="polite">
                {([seat, opponent] as const).map((index) => (
                  <div
                    className="air-hockey-score"
                    key={index}
                    data-seat={index}
                  >
                    <dt className="air-hockey-score-name">
                      {index === seat ? "You" : game.seats[index].nickname}
                    </dt>
                    <dd>{game.frame.score[index]}</dd>
                  </div>
                ))}
              </dl>
              <p className="air-hockey-status" role="status">
                {status}
              </p>
              <p
                className="air-hockey-instructions"
                id="air-hockey-instructions"
              >
                {room.status === "playing" &&
                  "Drag on your half or focus the rink and use the arrow keys."}
              </p>
            </section>
          )
        }
      />
    </main>
  );
}
