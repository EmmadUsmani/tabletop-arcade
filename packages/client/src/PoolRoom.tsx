import {
  type PoolFoul,
  type PoolRoomSnapshot,
  type PoolState,
  type PoolVector,
  placePoolCueBall,
  poolShotTargets,
  poolTable,
} from "@tabletop-arcade/shared";
import {
  lazy,
  type PointerEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { PoolHudInsets } from "./PoolScene";
import { PoolScoreboard } from "./PoolScoreboard";
import { RoomView, type RoomViewProps } from "./Rooms";
import { ScenePreview } from "./ScenePreview";

const PoolScene = lazy(() => import("./PoolScene"));
const { length, width, ballRadius } = poolTable;
const degreesToRadians = Math.PI / 180;
const headSpot = { x: length / 4, y: width / 2 };
const fouls: Record<PoolFoul, string> = {
  scratch: "Scratch",
  "no-contact": "No object ball hit",
  "wrong-first-ball": "Wrong ball hit first",
  "illegal-break": "Illegal break",
  "no-rail-or-pocket": "No cushion or pocket after contact",
};

type View = "aim" | "overhead" | "place";
type RevisionValue<T> = { revision: number; value: T };

function wrapAngle(angle: number) {
  return (((Math.round(angle * 20) % 7200) + 7200) % 7200) / 20;
}

function startingAngle(state: PoolState, cue: PoolVector) {
  const targets = poolShotTargets(state);
  let distance = Infinity;
  let angle = 0;
  for (const { number, position } of state.balls) {
    if (!targets.includes(number)) continue;
    const x = position.x - cue.x;
    const y = position.y - cue.y;
    const squared = x * x + y * y;
    if (squared >= distance) continue;
    distance = squared;
    angle = Math.atan2(y, x) / degreesToRadians;
  }
  return wrapAngle(angle);
}

function poolTurnText(
  room: PoolRoomSnapshot,
  playerId: string,
  state: PoolState,
  watching: boolean,
) {
  const shooter = room.players.find(({ id }) => id === state.turnId);
  if (watching) {
    if (state.turnId === playerId && !room.debugAutoplay)
      return "Your shot is rolling";
    return shooter
      ? `${shooter.nickname}’s shot is rolling`
      : "Shot in progress";
  }
  const winner = room.players.find(({ id }) => id === state.winnerId);
  if (state.winnerId) {
    return state.winnerId === playerId
      ? "You win the rack"
      : winner
        ? `${winner.nickname} wins the rack`
        : "Rack complete";
  }
  if (room.debugAutoplay && shooter) return `${shooter.nickname} is thinking`;
  if (state.turnId === playerId) {
    if (state.isBreak) return "Your break";
    return state.ballInHand ? "Your shot · Ball in hand" : "Your shot";
  }
  if (shooter?.kind === "cpu") return `${shooter.nickname} is thinking`;
  return shooter?.connected
    ? `${shooter.nickname} to shoot`
    : `Waiting for ${shooter?.nickname ?? "the shooter"}`;
}

function firstContactText(state: PoolState) {
  const targets = poolShotTargets(state);
  if (state.mode === "9-ball" || targets.length <= 1) return targets.join(", ");
  if (state.isBreak) return "";
  if (state.solidsPlayerId)
    return state.solidsPlayerId === state.turnId ? "Solids" : "Stripes";
  return targets.includes(8) ? targets.join(", ") : "Any solid or stripe";
}

function PoolTableText({
  state,
  cue,
  watching,
}: {
  state: PoolState;
  cue?: PoolVector;
  watching: boolean;
}) {
  return (
    <section
      id="pool-table-text"
      className="room-popover pool-table-text"
      popover="auto"
      aria-labelledby="pool-table-heading"
    >
      <h2 id="pool-table-heading">Ball positions</h2>
      {watching && <p className="pool-hint">Positions before the shot.</p>}
      <p className="pool-hint">
        Centimeters from the head cushion and the right cushion, facing the
        rack.
      </p>
      {!cue && state.ballInHand && (
        <p className="pool-hint">Cue ball in hand.</p>
      )}
      <table>
        <thead>
          <tr>
            <th scope="col">Ball</th>
            <th scope="col">Along</th>
            <th scope="col">Across</th>
            {cue && <th scope="col">Aim</th>}
          </tr>
        </thead>
        <tbody>
          {state.balls.map(({ number, position }) => (
            <tr key={number}>
              <th scope="row">{number === 0 ? "Cue" : number}</th>
              <td>{(position.x * 100).toFixed(1)}</td>
              <td>{(position.y * 100).toFixed(1)}</td>
              {cue && (
                <td>
                  {number === 0
                    ? "—"
                    : `${wrapAngle(Math.atan2(position.y - cue.y, position.x - cue.x) / degreesToRadians)}°`}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function PoolRoom({
  room,
  ...viewProps
}: Omit<RoomViewProps, "room" | "gameControls" | "gameScoreboard"> & {
  room: PoolRoomSnapshot;
}) {
  const { act, disabled, playerId } = viewProps;
  const pool = room.pool;
  const state = pool?.state;
  const inGame = state !== undefined;
  const revision = pool?.revision ?? 0;
  const playback = pool?.playback;
  const screen = useRef<HTMLElement>(null);
  const [hudInsets, setHudInsets] = useState<PoolHudInsets>();
  const playbackClock = useRef({ revision: -1, startedAt: 0 });

  useLayoutEffect(() => {
    const root = screen.current;
    if (!inGame || !root) return;
    const header = root.querySelector(".room-top");
    const upperHud = root.querySelector(".room-status-bar");
    const controls = root.querySelector(".pool-controls");
    if (!header || !upperHud || !controls) return;

    const measure = () => {
      const surface = root.getBoundingClientRect();
      const top = Math.ceil(
        upperHud.getBoundingClientRect().bottom - surface.top,
      );
      const bottom = Math.ceil(
        surface.bottom - controls.getBoundingClientRect().top,
      );
      setHudInsets((current) =>
        current?.top === top && current.bottom === bottom
          ? current
          : { top, bottom },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [root, header, upperHud, controls])
      observer.observe(element);
    return () => observer.disconnect();
  }, [inGame]);

  useLayoutEffect(() => {
    if (!playback) return;
    const startedAt = performance.now() - playback.elapsedMs;
    // Room updates can advance an existing shot without seeking backward.
    playbackClock.current = {
      revision,
      startedAt:
        playbackClock.current.revision === revision
          ? Math.min(startedAt, playbackClock.current.startedAt)
          : startedAt,
    };
  }, [playback, revision]);
  const cue = state?.balls.find(({ number }) => number === 0)?.position;
  const ownTurn =
    !room.debugAutoplay && !playback && state?.turnId === playerId;
  const canPlace = !!state && ownTurn && (state.isBreak || state.ballInHand);
  const [requestedView, setRequestedView] = useState<RevisionValue<View>>();
  const [selectedAim, setSelectedAim] = useState<RevisionValue<number>>();
  const [selectedPosition, setSelectedPosition] =
    useState<RevisionValue<PoolVector>>();
  const [power, setPower] = useState(80);
  const [tip, setTip] = useState<PoolVector>({ x: 0, y: 0 });
  const drag = useRef<{ id: number; x: number }>(null);
  const aim =
    selectedAim?.revision === revision
      ? selectedAim.value
      : state && cue
        ? startingAngle(state, cue)
        : 0;
  const view = playback
    ? "watch"
    : !ownTurn
      ? "overhead"
      : canPlace && !cue
        ? "place"
        : requestedView?.revision === revision
          ? requestedView.value
          : "aim";
  const angle = aim * degreesToRadians;
  const direction = { x: Math.cos(angle), y: Math.sin(angle) };
  const maxX = state?.isBreak ? headSpot.x : length - ballRadius;
  const position =
    selectedPosition?.revision === revision
      ? selectedPosition.value
      : (cue ?? headSpot);
  const legalPosition =
    view === "place" &&
    !!state &&
    !!placePoolCueBall(state, playerId, position);
  const showCue = view === "aim" && !!cue;
  const canShoot = showCue && !disabled;

  function changeAim(next: number) {
    setSelectedAim({ revision, value: wrapAngle(next) });
  }

  function setView(value: View) {
    setRequestedView({ revision, value });
  }

  function changePosition(next: PoolVector) {
    setSelectedPosition({ revision, value: next });
  }

  function dragStart(event: PointerEvent<HTMLDivElement>) {
    if (!canShoot || event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX };
  }

  function dragAim(event: PointerEvent<HTMLDivElement>) {
    const motion = drag.current;
    if (!canShoot || motion?.id !== event.pointerId) return;
    const delta = event.clientX - motion.x;
    motion.x = event.clientX;
    if (delta === 0) return;
    setSelectedAim((previous) => ({
      revision,
      value: wrapAngle(
        (previous?.revision === revision ? previous.value : aim) - delta * 0.15,
      ),
    }));
  }

  function updateTip(axis: "x" | "y", value: number) {
    const other = tip[axis === "x" ? "y" : "x"];
    const limit = Math.floor(Math.sqrt(100 * 100 - other * other));
    setTip({ ...tip, [axis]: Math.max(-limit, Math.min(limit, value)) });
  }

  const target = ownTurn && state ? firstContactText(state) : "";
  const lastShot = state?.lastShot;
  const shooter = room.players.find(({ id }) => id === lastShot?.shooterId);
  const pocketed = lastShot?.pocketed.filter((number) => number !== 0) ?? [];
  const shotText = lastShot
    ? [
        lastShot.fouls.map((foul) => fouls[foul]).join(" · "),
        pocketed.length ? `Pocketed ${pocketed.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <main ref={screen} className="room-screen pool-screen">
      <figure className="room-scene" aria-label="Pool table" data-view={view}>
        <div
          className="pool-stage"
          onPointerDown={dragStart}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onPointerMove={dragAim}
        >
          <ScenePreview>
            <PoolScene
              balls={state?.balls}
              playback={playback}
              playbackClock={playbackClock}
              cue={showCue ? cue : undefined}
              direction={direction}
              hudInsets={inGame ? hudInsets : undefined}
              power={power / 100}
              tipOffset={{ x: tip.x / 100, y: tip.y / 100 }}
              placement={
                view === "place"
                  ? { position, legal: legalPosition }
                  : undefined
              }
              onPlace={
                view === "place" && !disabled ? changePosition : undefined
              }
            />
          </ScenePreview>
        </div>
      </figure>
      <RoomView
        room={room}
        {...viewProps}
        gameScoreboard={
          state && (
            <PoolScoreboard
              state={state}
              players={room.players}
              playerId={playerId}
            />
          )
        }
        gameControls={
          state && (
            <>
              <section className="pool-controls" aria-label="Pool controls">
                <div className="pool-control-top">
                  <p className="pool-turn" aria-live="polite">
                    {poolTurnText(room, playerId, state, !!playback)}
                  </p>
                  {ownTurn && cue && view !== "place" && (
                    <button
                      type="button"
                      className="room-button compact"
                      disabled={disabled}
                      onClick={() =>
                        setView(view === "aim" ? "overhead" : "aim")
                      }
                    >
                      {view === "aim" ? "Overhead view" : "Aim view"}
                    </button>
                  )}
                </div>
                {!playback && shotText && (
                  <p className="pool-outcome" aria-live="polite">
                    {shooter ? `${shooter.nickname} · ` : ""}
                    {shotText}
                  </p>
                )}
                {target && (
                  <p className="pool-hint">First contact · {target}</p>
                )}
                {view === "place" ? (
                  <form
                    id="pool-placement"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!disabled && legalPosition)
                        void act({
                          type: "pool_place_cue",
                          revision,
                          position,
                        });
                    }}
                  >
                    <p className="pool-hint">
                      {state.isBreak
                        ? "Place behind the head string."
                        : "Choose an open spot on the cloth."}
                    </p>
                    <div className="pool-range-grid">
                      <label>
                        Along table
                        <input
                          type="range"
                          min={ballRadius}
                          max={maxX}
                          step="any"
                          value={Math.min(
                            maxX,
                            Math.max(ballRadius, position.x),
                          )}
                          disabled={disabled}
                          onChange={(event) =>
                            changePosition({
                              ...position,
                              x: event.currentTarget.valueAsNumber,
                            })
                          }
                        />
                      </label>
                      <label>
                        Across table
                        <input
                          type="range"
                          min={ballRadius}
                          max={width - ballRadius}
                          step="any"
                          value={Math.min(
                            width - ballRadius,
                            Math.max(ballRadius, position.y),
                          )}
                          disabled={disabled}
                          onChange={(event) =>
                            changePosition({
                              ...position,
                              y: event.currentTarget.valueAsNumber,
                            })
                          }
                        />
                      </label>
                    </div>
                  </form>
                ) : showCue ? (
                  <form
                    id="pool-shot"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (canShoot)
                        void act({
                          type: "pool_shoot",
                          revision,
                          shot: {
                            direction,
                            power: power / 100,
                            tipOffset: { x: tip.x / 100, y: tip.y / 100 },
                          },
                        });
                    }}
                  >
                    <p className="pool-hint">Drag on the table to aim.</p>
                    <div className="pool-range-grid">
                      <label>
                        <span>
                          Aim{" "}
                          <span className="pool-value" aria-hidden="true">
                            {aim}°
                          </span>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="359.95"
                          step="0.05"
                          value={aim}
                          aria-valuetext={`${aim} degrees`}
                          disabled={disabled}
                          onChange={(event) =>
                            changeAim(event.currentTarget.valueAsNumber)
                          }
                        />
                      </label>
                      <label>
                        <span>
                          Power{" "}
                          <span className="pool-value" aria-hidden="true">
                            {power}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min="1"
                          max="100"
                          value={power}
                          aria-valuetext={`${power} percent`}
                          disabled={disabled}
                          onChange={(event) =>
                            setPower(event.currentTarget.valueAsNumber)
                          }
                        />
                      </label>
                    </div>
                    <div className="pool-spin">
                      <span className="pool-spin-ball" aria-hidden="true">
                        <span
                          className="pool-spin-contact"
                          style={{
                            left: `${50 + tip.x * 0.4}%`,
                            top: `${50 - tip.y * 0.4}%`,
                          }}
                        />
                      </span>
                      <div className="pool-range-grid">
                        <label>
                          Side spin
                          <input
                            type="range"
                            min="-100"
                            max="100"
                            value={tip.x}
                            aria-valuetext={
                              tip.x === 0
                                ? "Center"
                                : `${Math.abs(tip.x)} percent ${tip.x > 0 ? "right" : "left"}`
                            }
                            disabled={disabled}
                            onChange={(event) =>
                              updateTip("x", event.currentTarget.valueAsNumber)
                            }
                          />
                        </label>
                        <label>
                          Top / back spin
                          <input
                            type="range"
                            min="-100"
                            max="100"
                            value={tip.y}
                            aria-valuetext={
                              tip.y === 0
                                ? "Center"
                                : `${Math.abs(tip.y)} percent ${tip.y > 0 ? "top" : "back"}`
                            }
                            disabled={disabled}
                            onChange={(event) =>
                              updateTip("y", event.currentTarget.valueAsNumber)
                            }
                          />
                        </label>
                      </div>
                    </div>
                  </form>
                ) : null}
                <div className="pool-actions">
                  {view === "place" && (
                    <>
                      <button
                        type="submit"
                        form="pool-placement"
                        className="room-button primary compact"
                        disabled={disabled || !legalPosition}
                      >
                        Confirm placement
                      </button>
                      {cue && (
                        <button
                          type="button"
                          className="room-button compact"
                          disabled={disabled}
                          onClick={() => setView("aim")}
                        >
                          Cancel
                        </button>
                      )}
                    </>
                  )}
                  {showCue && (
                    <>
                      <button
                        type="submit"
                        form="pool-shot"
                        className="room-button primary compact"
                        disabled={!canShoot}
                      >
                        Shoot
                      </button>
                      {canPlace && (
                        <button
                          type="button"
                          className="room-button compact"
                          disabled={disabled}
                          onClick={() => setView("place")}
                        >
                          Place cue ball
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    className="room-button compact"
                    popoverTarget="pool-table-text"
                  >
                    Table text
                  </button>
                </div>
              </section>
              <PoolTableText state={state} cue={cue} watching={!!playback} />
            </>
          )
        }
      />
    </main>
  );
}
