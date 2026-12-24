import {
  type AirHockeyRoomSnapshot,
  airHockeyPushCooldownSteps,
  airHockeyStepMs,
  airHockeyTable,
  clampAirHockeyMallet,
  otherAirHockeySeat,
  type Vector2,
} from "@tabletop-arcade/shared";
import { lazy, type PointerEvent, useEffect, useRef, useState } from "react";
import {
  PerspectiveCamera,
  Plane,
  Raycaster,
  Vector2 as ScreenPoint,
  Vector3,
} from "three";
import { positionAirHockeyCamera } from "./airHockeyCamera";
import type { AirHockeyUpdates } from "./airHockeyUpdates";
import { RoomView, type RoomViewProps } from "./Rooms";
import { ScenePreview } from "./ScenePreview";

const AirHockeyScene = lazy(() => import("./AirHockeyScene"));
const pushCooldownMs = airHockeyPushCooldownSteps * airHockeyStepMs;
const mouseSensitivity = 0.0025;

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
}: Omit<RoomViewProps, "room" | "gameControls" | "gameScoreboard"> & {
  room: AirHockeyRoomSnapshot;
  updates: AirHockeyUpdates | null;
  moveMallet: (target: Vector2, push?: true) => boolean;
}) {
  const game = room.airHockey;
  const frame = game?.frame;
  const rally = frame?.rally;
  const seat = game?.seats[1].id === viewProps.playerId ? 1 : 0;
  const opponent = otherAirHockeySeat(seat);
  const paused = room.players.some(
    (player) => player.kind === "human" && !player.connected,
  );
  const serving = (frame?.serveTicks ?? 0) > 0;
  const playerControls = room.status === "playing" && !room.debugAutoplay;
  const canPlay = !!game && playerControls && !viewProps.disabled && !paused;
  const active = canPlay && !serving;
  const rink = useRef<HTMLElement>(null);
  const target = useRef<Vector2>(undefined);
  const dragFrom = useRef<Vector2>(undefined);
  const pushQueuedAt = useRef(-Infinity);
  const pushedAt = useRef(-Infinity);
  const [locked, setLocked] = useState(false);
  const [dragWithMouse, setDragWithMouse] = useState(false);
  const [overhead, setOverhead] = useState(false);
  const direction = seat === 0 ? 1 : -1;

  useEffect(() => {
    const element = rink.current;
    if (!element) return;
    function lockChanged() {
      const hasLock = document.pointerLockElement === element;
      setLocked(hasLock);
      if (hasLock) setDragWithMouse(false);
    }
    function lockFailed() {
      setDragWithMouse(true);
    }
    function handleKeyDown(event: KeyboardEvent) {
      const hasLock = document.pointerLockElement === element;
      if (event.key === "Escape" && hasLock) {
        document.exitPointerLock();
      } else if (
        (hasLock || document.activeElement === element) &&
        event.key.toLowerCase() === "v" &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.repeat
      ) {
        setOverhead((current) => !current);
      }
    }
    document.addEventListener("pointerlockchange", lockChanged);
    document.addEventListener("pointerlockerror", lockFailed);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerlockchange", lockChanged);
      document.removeEventListener("pointerlockerror", lockFailed);
      document.removeEventListener("keydown", handleKeyDown, true);
      if (document.pointerLockElement === element) document.exitPointerLock();
    };
  }, []);

  useEffect(() => {
    if (locked && !canPlay && document.pointerLockElement === rink.current)
      document.exitPointerLock();
  }, [canPlay, locked]);

  useEffect(() => {
    target.current = undefined;
    dragFrom.current = undefined;
    pushQueuedAt.current = -Infinity;
    pushedAt.current = -Infinity;
    if (!active || !updates) return;

    let sent: Vector2 | undefined;
    const timer = setInterval(() => {
      const next = target.current;
      const now = performance.now();
      const push = now - pushQueuedAt.current < pushCooldownMs;
      if (updates.latest.rally !== rally || !next || (next === sent && !push))
        return;
      if (moveMallet(next, push ? true : undefined)) {
        sent = next;
        if (push) {
          pushQueuedAt.current = -Infinity;
          pushedAt.current = now;
        }
      }
    }, airHockeyStepMs * 2);
    return () => clearInterval(timer);
  }, [active, rally, moveMallet, updates]);

  const [pointer] = useState(() => ({
    camera: new PerspectiveCamera(),
    ray: new Raycaster(),
    plane: new Plane(new Vector3(0, 1, 0), 0),
    hit: new Vector3(),
    ndc: new ScreenPoint(),
  }));
  function track(event: PointerEvent<HTMLElement>) {
    if (!active || locked || dragWithMouse || event.pointerType !== "mouse")
      return;
    const box = event.currentTarget.getBoundingClientRect();
    const { camera, ray, plane, hit, ndc } = pointer;
    positionAirHockeyCamera(
      camera,
      seat,
      box.width / box.height,
      overhead ? 1 : 0,
    );
    camera.updateMatrixWorld();

    ray.setFromCamera(
      ndc.set(
        (2 * (event.clientX - box.left)) / box.width - 1,
        1 - (2 * (event.clientY - box.top)) / box.height,
      ),
      camera,
    );
    const point = ray.ray.intersectPlane(plane, hit);
    if (point)
      target.current = clampAirHockeyMallet(seat, { x: point.x, y: point.z });
  }

  function nudge(x: number, y: number) {
    if (!active || !updates) return;
    if (
      !overhead &&
      rink.current &&
      rink.current.clientWidth >= rink.current.clientHeight
    )
      [x, y] = [y, -x];
    const from = target.current ?? updates.latest.mallets[seat];
    target.current = clampAirHockeyMallet(seat, {
      x: from.x + x * direction,
      y: from.y + y * direction,
    });
  }

  function pushShot() {
    if (!active || !updates) return;
    const now = performance.now();
    if (now - Math.max(pushQueuedAt.current, pushedAt.current) < pushCooldownMs)
      return;
    target.current ??= updates.latest.mallets[seat];
    pushQueuedAt.current = now;
  }

  function lockMouse() {
    const element = rink.current;
    if (!active || !element) return;
    element.focus({ preventScroll: true });
    if (!element.requestPointerLock) {
      setDragWithMouse(true);
      return;
    }
    // Older browsers report failure through pointerlockerror instead of a promise.
    void element.requestPointerLock()?.catch(() => setDragWithMouse(true));
  }

  function dragMallet(event: PointerEvent<HTMLElement>) {
    const from = dragFrom.current;
    if (
      !active ||
      !from ||
      !event.currentTarget.hasPointerCapture(event.pointerId)
    )
      return;
    const scale = Math.min(
      event.currentTarget.clientWidth,
      event.currentTarget.clientHeight,
    );
    if (scale === 0) return;
    nudge(
      ((event.clientX - from.x) / scale) * airHockeyTable.width,
      ((event.clientY - from.y) / scale) * airHockeyTable.length,
    );
    dragFrom.current = { x: event.clientX, y: event.clientY };
  }

  const [countdown, setCountdown] = useState(3);
  useEffect(() => {
    if (!serving || !updates || rally !== 0) return;
    function update() {
      setCountdown(
        Math.max(
          1,
          Math.ceil(
            ((updates?.latest.serveTicks ?? 0) * airHockeyStepMs) / 1000,
          ),
        ),
      );
    }
    update();
    const id = window.setInterval(update, 100);
    return () => window.clearInterval(id);
  }, [serving, updates, rally]);
  let status = "";
  if (frame?.winner != null) {
    status =
      frame.winner === seat
        ? "You win!"
        : `${game?.seats[opponent].nickname} wins!`;
    if (frame.lastGoal === null) status += " Your opponent left the match.";
  } else if (paused) {
    status = "Match paused while a player reconnects.";
  } else if (
    serving &&
    frame?.rally === 0 &&
    room.debugAutoplay === undefined
  ) {
    status = `Face-off in ${countdown}`;
  } else if (serving && frame) {
    status =
      frame.lastGoal === null
        ? room.debugAutoplay !== undefined
          ? "Face-off at center."
          : "Puck stuck. Face-off at center."
        : frame.lastGoal === seat
          ? "You scored!"
          : `${game?.seats[opponent].nickname} scored!`;
  } else if (room.debugAutoplay) {
    status = "CPU controls both mallets.";
  }

  return (
    <main className="room-screen air-hockey-screen">
      <figure className="room-scene" aria-label="Air hockey table">
        <div className="air-hockey-stage">
          <section
            ref={rink}
            className="air-hockey-rink"
            data-active={active}
            data-locked={locked}
            aria-label="Mallet controls"
            aria-describedby={
              playerControls ? "air-hockey-instructions" : undefined
            }
            tabIndex={canPlay ? 0 : undefined}
            onPointerDown={(event) => {
              if (!active || event.button !== 0 || !event.isPrimary) return;
              if (document.pointerLockElement === event.currentTarget) {
                pushShot();
                return;
              }
              if (event.pointerType === "mouse" && !dragWithMouse) {
                event.preventDefault();
                event.currentTarget.focus({ preventScroll: true });
                track(event);
                pushShot();
                return;
              }
              event.currentTarget.focus({ preventScroll: true });
              event.currentTarget.setPointerCapture(event.pointerId);
              dragFrom.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerMove={(event) => {
              track(event);
              dragMallet(event);
            }}
            onLostPointerCapture={() => {
              dragFrom.current = undefined;
            }}
            onMouseMove={(event) => {
              if (document.pointerLockElement === event.currentTarget)
                nudge(
                  event.movementX * mouseSensitivity,
                  event.movementY * mouseSensitivity,
                );
            }}
            onKeyDown={(event) => {
              if (!active) return;
              if (event.code === "Space") {
                event.preventDefault();
                if (!event.repeat) pushShot();
                return;
              }
              const offset = keyMotion[event.key];
              if (!offset) return;
              event.preventDefault();
              nudge(offset.x, offset.y);
            }}
          >
            <ScenePreview>
              <AirHockeyScene
                seat={seat}
                updates={updates}
                target={target}
                pushedAt={pushedAt}
                active={active}
                overhead={overhead}
              />
            </ScenePreview>
          </section>
        </div>
      </figure>
      <RoomView
        room={room}
        {...viewProps}
        gameScoreboard={
          game && (
            <section
              className="scoreboard air-hockey-board"
              aria-label="Air hockey score"
            >
              <dl aria-live="polite">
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
            </section>
          )
        }
        gameControls={
          game && (
            <>
              <p className="air-hockey-status" role="status">
                {status}
              </p>
              <div className="air-hockey-controls">
                {playerControls && (
                  <p id="air-hockey-instructions">
                    {locked ? (
                      "Move mouse · Click to push · Esc to release"
                    ) : (
                      <>
                        <span className="air-hockey-key-hint">
                          {dragWithMouse
                            ? "Drag or use arrow keys · Click"
                            : "Move mouse · Click"}{" "}
                          or Space to push
                        </span>
                        <span className="air-hockey-touch-hint">
                          Drag to move
                        </span>
                      </>
                    )}
                    <span className="air-hockey-key-hint">
                      {" "}
                      · V to switch view
                    </span>
                  </p>
                )}
                <div className="air-hockey-actions">
                  {playerControls && !locked && (
                    <>
                      <button
                        className="room-button compact air-hockey-lock"
                        type="button"
                        onClick={lockMouse}
                        disabled={!active || !document.body.requestPointerLock}
                      >
                        Lock mouse
                      </button>
                      <button
                        className="room-button compact"
                        type="button"
                        onClick={pushShot}
                        disabled={!active}
                      >
                        Push shot
                      </button>
                    </>
                  )}
                  <button
                    className="room-button compact air-hockey-camera"
                    type="button"
                    aria-pressed={overhead}
                    aria-keyshortcuts="V"
                    onClick={() => setOverhead((current) => !current)}
                  >
                    Overhead view
                  </button>
                </div>
              </div>
            </>
          )
        }
      />
    </main>
  );
}
