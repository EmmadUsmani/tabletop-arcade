import {
  type PoolRoomSnapshot,
  type PoolShot,
  type PoolState,
  type PoolVector,
  placePoolCueBall,
  poolShotTargets,
  poolTable,
} from "@tabletop-arcade/shared";
import {
  lazy,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Lake } from "./Lake";
import type { PoolHudInsets } from "./PoolCamera";
import { PoolCameraMenu } from "./PoolCameraMenu";
import { PoolScoreboard, PoolSummaryCard } from "./PoolScoreboard";
import {
  choosePoolCamera,
  type PoolCameraSituation,
  poolCameraSettings,
  readPoolCameraPreferences,
  savePoolCameraPreferences,
} from "./poolCameraPreferences";
import { poolReplayDirection } from "./poolFollow";
import { RoomView, type RoomViewProps } from "./Rooms";
import { ScenePreview } from "./ScenePreview";

const PoolScene = lazy(() => import("./PoolScene"));
const { length, width, ballRadius } = poolTable;
const degreesToRadians = Math.PI / 180;
const headSpot = { x: length / 4, y: width / 2 };

type View = "aim" | "overhead" | "place";
type ShotPhase = "flight" | "hold" | "rolling";
type RevisionValue<T> = { revision: number; value: T };

function wrapAngle(angle: number) {
  return (((Math.round(angle * 20) % 7200) + 7200) % 7200) / 20;
}

function aimDirection(aim: number) {
  const angle = aim * degreesToRadians;
  return { x: Math.cos(angle), y: Math.sin(angle) };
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
  sendAim,
  localTimeForServerTime,
  ...viewProps
}: Omit<
  RoomViewProps,
  "room" | "gameControls" | "gameScoreboard" | "gameTools"
> & {
  room: PoolRoomSnapshot;
  sendAim?: (revision: number, shot: PoolShot | null) => void;
  localTimeForServerTime: (serverTime: number) => number;
}) {
  const { act, disabled, playerId } = viewProps;
  const pool = room.pool;
  const state = pool?.state;
  const inGame = state !== undefined;
  const revision = pool?.revision ?? 0;
  const playback = pool?.playback;
  const summary = playback ? undefined : pool?.shotSummary;
  const [cameraPreferences, setCameraPreferences] = useState(
    readPoolCameraPreferences,
  );
  const cameraSettings = poolCameraSettings(cameraPreferences);
  const screen = useRef<HTMLElement>(null);
  const [hudInsets, setHudInsets] = useState<PoolHudInsets>();
  const serverStart = playback?.startsAt;
  const serverSettle = playback?.cameraSettlesAt;
  const shotTiming = useMemo(() => {
    if (serverStart === undefined || serverSettle === undefined) return;
    const startsAt = localTimeForServerTime(serverStart);
    return {
      startsAt,
      cameraSettlesAt: startsAt - (serverStart - serverSettle),
    };
  }, [localTimeForServerTime, serverStart, serverSettle]);
  const [shotProgress, setShotProgress] = useState<{
    timing: typeof shotTiming;
    phase: ShotPhase;
  }>();
  const shotPhase = shotTiming
    ? shotProgress?.timing === shotTiming
      ? shotProgress.phase
      : "flight"
    : undefined;

  useLayoutEffect(() => {
    if (!shotTiming) return;
    const { cameraSettlesAt, startsAt } = shotTiming;
    let timer: number;
    function update() {
      const now = performance.now();
      const phase =
        now < cameraSettlesAt ? "flight" : now < startsAt ? "hold" : "rolling";
      setShotProgress({ timing: shotTiming, phase });
      if (phase !== "rolling")
        timer = window.setTimeout(
          update,
          Math.ceil((phase === "flight" ? cameraSettlesAt : startsAt) - now),
        );
    }
    update();
    return () => window.clearTimeout(timer);
  }, [shotTiming]);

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

  const cue = state?.balls.find(({ number }) => number === 0)?.position;
  const ownShooter = !room.debugAutoplay && state?.turnId === playerId;
  const ownTurn = ownShooter && !summary && !playback;
  const canPlace = !!state && ownTurn && (state.isBreak || state.ballInHand);
  const [requestedView, setRequestedView] = useState<RevisionValue<View>>();
  const [selectedAim, setSelectedAim] = useState<RevisionValue<number>>();
  const [selectedPosition, setSelectedPosition] =
    useState<RevisionValue<PoolVector>>();
  const [power, setPower] = useState(80);
  const [charging, setCharging] = useState(false);
  const [tip, setTip] = useState<PoolVector>({ x: 0, y: 0 });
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
          : state?.isBreak
            ? "aim"
            : "overhead";
  const shot = useMemo(
    () => ({
      direction: aimDirection(aim),
      power: power / 100,
      tipOffset: { x: tip.x / 100, y: tip.y / 100 },
    }),
    [aim, power, tip],
  );
  const maxX = state?.isBreak ? headSpot.x : length - ballRadius;
  const position =
    selectedPosition?.revision === revision
      ? selectedPosition.value
      : (cue ?? headSpot);
  const legalPosition =
    view === "place" &&
    !!state &&
    !!placePoolCueBall(state, playerId, position);
  const canAim = ownTurn && cue !== undefined && view !== "place";
  const showShotControls = canAim;
  const canShoot = showShotControls && !disabled;
  const shownShot = playback
    ? undefined
    : ownTurn
      ? canAim
        ? shot
        : undefined
      : pool?.aim;
  // A missing cue means placement is required. While a break or ball-in-hand
  // shooter repositions an existing cue, their shared aim is cleared.
  const watchingPlacement =
    !summary &&
    !ownShooter &&
    (state?.isBreak || state?.ballInHand) &&
    !pool?.aim;
  let situation: PoolCameraSituation = "idle";
  if (playback) {
    situation = ownShooter ? "own-shot" : "other-shot";
  } else if (
    state?.turnId &&
    (!summary || cameraSettings.watchingAim === "shooter")
  ) {
    if (!cue || view === "place" || watchingPlacement) situation = "placement";
    else if (!ownShooter) situation = "other-aim";
    else situation = view === "overhead" && !summary ? "planning" : "own-aim";
  }
  const cameraView = choosePoolCamera(cameraSettings, situation);
  const staysInAim =
    cameraView === "stay" &&
    (ownShooter || cameraSettings.watchingAim === "shooter");
  const cameraCue =
    cameraView === "aim" || cameraView === "shooter" || staysInAim
      ? cue
      : undefined;
  const cameraDirection =
    cameraView === "shooter"
      ? (pool?.aim?.direction ?? aimDirection(aim))
      : staysInAim && playback
        ? poolReplayDirection(playback)
        : shot.direction;
  const latestAim = useRef<PoolShot | null>(null);
  const canShareAim = ownTurn && !!cue;
  useLayoutEffect(() => {
    latestAim.current = canAim ? shot : null;
  }, [canAim, shot]);
  useEffect(() => {
    if (!sendAim || !canShareAim) return;
    let sent: PoolShot | null = null;
    const timer = window.setInterval(() => {
      if (sent === latestAim.current) return;
      sent = latestAim.current;
      sendAim(revision, sent);
    }, 100);
    return () => window.clearInterval(timer);
  }, [canShareAim, revision, sendAim]);

  const targets = useMemo(() => (state ? poolShotTargets(state) : []), [state]);

  function changeAim(next: number) {
    setSelectedAim({ revision, value: wrapAngle(next) });
  }

  function setView(value: View) {
    setRequestedView({ revision, value });
  }

  function togglePlanningView() {
    setView(view === "aim" ? "overhead" : "aim");
  }

  const handleViewShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (
      !canAim ||
      disabled ||
      event.defaultPrevented ||
      event.repeat ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.key.toLowerCase() !== "v"
    ) {
      return;
    }

    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.matches('input:not([type="range"]), textarea, select'))
    ) {
      return;
    }

    event.preventDefault();
    togglePlanningView();
  });

  useEffect(() => {
    if (!inGame) return;
    const onKeyDown = (event: KeyboardEvent) => handleViewShortcut(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inGame]);

  function changePosition(next: PoolVector) {
    setSelectedPosition({ revision, value: next });
  }

  function shoot(nextPower: number) {
    if (canShoot)
      void act({
        type: "pool_shoot",
        revision,
        shot: { ...shot, power: nextPower / 100 },
      });
  }

  const fire = useEffectEvent((amount: number) => shoot(amount));
  useEffect(() => {
    if (!canShoot) return;
    let began = 0,
      timer = 0;
    function start(e: KeyboardEvent) {
      if (
        e.code !== "Space" ||
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.querySelector(":popover-open") ||
        (e.target instanceof HTMLElement &&
          e.target.matches("button,select,textarea,input:not([type=range])"))
      )
        return;
      e.preventDefault();
      began = performance.now();
      setCharging(true);
      timer = window.setInterval(
        () =>
          setPower(Math.min(100, Math.ceil((performance.now() - began) / 10))),
        24,
      );
    }
    function stop() {
      clearInterval(timer);
      began = 0;
      setCharging(false);
    }
    function release(e: KeyboardEvent) {
      if (e.code !== "Space" || !began) return;
      const power = Math.max(
        1,
        Math.min(100, Math.round((performance.now() - began) / 10)),
      );
      stop();
      fire(power);
    }
    window.addEventListener("keydown", start);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", stop);
    return () => {
      stop();
      window.removeEventListener("keydown", start);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", stop);
    };
  }, [canShoot]);
  function confirmPlacement(next: PoolVector) {
    if (
      !disabled &&
      view === "place" &&
      state &&
      placePoolCueBall(state, playerId, next)
    )
      void act({ type: "pool_place_cue", revision, position: next });
  }

  function aimTip(event: React.PointerEvent<HTMLSpanElement>) {
    if (disabled || event.buttons !== 1) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5,
      y = 0.5 - (event.clientY - rect.top) / rect.height;
    const factor = 100 / Math.max(0.4, Math.hypot(x, y));
    setTip({ x: Math.trunc(x * factor), y: Math.trunc(y * factor) });
  }
  function updateTip(axis: "x" | "y", value: number) {
    const other = tip[axis === "x" ? "y" : "x"];
    const limit = Math.floor(Math.sqrt(100 * 100 - other * other));
    setTip({ ...tip, [axis]: Math.max(-limit, Math.min(limit, value)) });
  }

  const target = ownTurn && state ? firstContactText(state) : "";

  return (
    <main ref={screen} className="room-screen pool-screen">
      <Lake play />
      {charging && (
        <div className="charge" aria-hidden="true">
          <span className="meter" style={{ width: `${power}%` }} />
          {power}%
        </div>
      )}
      <figure
        className="room-scene"
        aria-label="Pool table"
        data-view={view}
        data-camera={cameraView}
        data-shot-phase={shotPhase}
      >
        <div className="pool-stage">
          <ScenePreview>
            <PoolScene
              balls={state?.balls}
              playback={playback}
              shotTiming={shotTiming}
              cue={cue}
              cameraView={cameraView}
              cameraCue={cameraCue}
              cameraDirection={cameraDirection}
              firstContact={pool?.shotSummary?.firstContact?.number ?? null}
              shot={shownShot}
              targets={targets}
              hudInsets={inGame ? hudInsets : undefined}
              controls={
                canShoot
                  ? {
                      mode: "aim",
                      overhead: view === "overhead",
                      aim,
                      onAim: changeAim,
                      onPower: setPower,
                      onTip: setTip,
                      onShoot: shoot,
                      onStartPlacement:
                        canPlace && cue
                          ? () => {
                              changePosition(cue);
                              setView("place");
                            }
                          : undefined,
                    }
                  : view === "place" && !disabled
                    ? {
                        mode: "place",
                        position,
                        onPreview: changePosition,
                        onPlace: confirmPlacement,
                      }
                    : undefined
              }
              revision={revision}
              placement={
                view === "place"
                  ? { position, legal: legalPosition }
                  : undefined
              }
            />
          </ScenePreview>
        </div>
      </figure>
      <RoomView
        room={room}
        {...viewProps}
        gameTools={
          inGame && (
            <button
              type="button"
              className="room-button compact pool-camera-button"
              popoverTarget="pool-camera-menu"
            >
              Camera
            </button>
          )
        }
        gameScoreboard={
          pool && (
            <PoolScoreboard
              state={pool.state}
              players={room.players}
              playerId={playerId}
              recentTurns={pool.recentTurns}
              showingSummary={!!summary}
            />
          )
        }
        gameControls={
          state && (
            <>
              <section
                className="pool-controls"
                aria-label="Pool controls"
                data-summary={!!summary}
              >
                <div role="status">
                  {summary && <PoolSummaryCard summary={summary} />}
                </div>
                {!summary && (
                  <div className="pool-control-top">
                    <p className="pool-turn" aria-live="polite">
                      {shotPhase === "flight" || shotPhase === "hold"
                        ? "Shot about to roll"
                        : poolTurnText(room, playerId, state, !!playback)}
                    </p>
                    {canAim && (
                      <button
                        type="button"
                        className="room-button compact"
                        aria-keyshortcuts="V"
                        disabled={disabled}
                        onClick={(event) => {
                          togglePlanningView();
                          if (event.detail > 0) event.currentTarget.blur();
                        }}
                      >
                        {view === "aim" ? "Overhead view (V)" : "Aim view (V)"}
                      </button>
                    )}
                  </div>
                )}
                {target && (
                  <p className="pool-hint">First contact · {target}</p>
                )}
                {view === "place" ? (
                  <form
                    id="pool-placement"
                    onSubmit={(event) => {
                      event.preventDefault();
                      confirmPlacement(position);
                    }}
                  >
                    <p className="pool-hint">
                      {state.isBreak
                        ? "Drag the ball behind the head string."
                        : "Drag the ball to an open spot."}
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
                ) : showShotControls ? (
                  <form
                    id="pool-shot"
                    onSubmit={(event) => {
                      event.preventDefault();
                      shoot(power);
                    }}
                  >
                    <p className="pool-hint">
                      {view === "overhead"
                        ? "Click to aim · Pull the cue or hold Space"
                        : "Drag to aim · Red dot for spin · Hold Space"}{" "}
                      · Release to shoot
                    </p>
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
                      <span
                        className="pool-spin-ball"
                        aria-hidden="true"
                        onPointerDown={(event) => {
                          event.currentTarget.setPointerCapture(
                            event.pointerId,
                          );
                          aimTip(event);
                        }}
                        onPointerMove={(event) => {
                          if (
                            event.currentTarget.hasPointerCapture(
                              event.pointerId,
                            )
                          )
                            aimTip(event);
                        }}
                      >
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
                  {showShotControls && (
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
              <PoolCameraMenu
                preferences={cameraPreferences}
                shotInProgress={!!playback}
                onChange={(preferences) => {
                  setCameraPreferences(preferences);
                  savePoolCameraPreferences(preferences);
                }}
              />
              <PoolTableText state={state} cue={cue} watching={!!playback} />
            </>
          )
        }
      />
    </main>
  );
}
