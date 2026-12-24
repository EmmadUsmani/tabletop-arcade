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
  type CSSProperties,
  lazy,
  type PointerEvent,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Glyph } from "./design/Icons";
import type { Mood } from "./design/Pawn";
import type { PoolHudInsets } from "./PoolCamera";
import { PoolCameraMenu } from "./PoolCameraMenu";
import { BallIcon, PoolScoreboard, PoolSummaryCard } from "./PoolScoreboard";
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

/** The cue ball, big enough to touch. Click or drag to place the tip. */
function SpinDial({
  tip,
  disabled,
  onTip,
}: {
  tip: PoolVector;
  disabled: boolean;
  onTip: (tip: PoolVector) => void;
}) {
  function place(event: PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    let x = ((event.clientX - box.left) / box.width - 0.5) * 2.5;
    let y = (0.5 - (event.clientY - box.top) / box.height) * 2.5;
    const reach = Math.hypot(x, y);
    if (reach > 1) {
      x /= reach;
      y /= reach;
    }
    // Snap back to dead center, which is what most shots want.
    if (reach < 0.12) x = y = 0;
    onTip({ x: Math.round(x * 99), y: Math.round(y * 99) });
  }
  return (
    <div
      className="pool-spin-ball"
      aria-hidden="true"
      onPointerDown={(event) => {
        if (disabled) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        place(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          place(event);
      }}
    >
      <span
        className="pool-spin-contact"
        style={{ left: `${50 + tip.x * 0.4}%`, top: `${50 - tip.y * 0.4}%` }}
      />
      <small>Spin</small>
    </div>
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
          : "aim";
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
  const showShotControls = view === "aim" && canAim;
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

  function confirmPlacement(next: PoolVector) {
    if (
      !disabled &&
      view === "place" &&
      state &&
      placePoolCueBall(state, playerId, next)
    )
      void act({ type: "pool_place_cue", revision, position: next });
  }

  function updateTip(axis: "x" | "y", value: number) {
    const other = tip[axis === "x" ? "y" : "x"];
    const limit = Math.floor(Math.sqrt(100 * 100 - other * other));
    setTip({ ...tip, [axis]: Math.max(-limit, Math.min(limit, value)) });
  }

  const target = ownTurn && state ? firstContactText(state) : "";
  const pieces = (state?.playerIds ?? room.players.map(({ id }) => id)).map(
    (id, seat) => {
      const shooter =
        summary?.shooter ===
        room.players.find((player) => player.id === id)?.nickname;
      const mood: Mood =
        state?.winnerId === id
          ? "happy"
          : summary && shooter
            ? summary.fouls.length
              ? "sad"
              : summary.pocketed.length
                ? "happy"
                : "idle"
            : state?.turnId === id && !playback
              ? "think"
              : "idle";
      return { id, seat, mood, own: id === playerId };
    },
  );

  return (
    <main ref={screen} className="room-screen pool-screen" data-world="pool">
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
              pieces={pieces}
              winner={state?.winnerId ?? undefined}
              placement={
                view === "place"
                  ? { position, legal: legalPosition }
                  : undefined
              }
            />
          </ScenePreview>
        </div>
      </figure>
      {state?.winnerId && !playback && (
        <p
          className="pool-victory"
          aria-hidden="true"
          data-own={state.winnerId === playerId}
        >
          {state.winnerId === playerId
            ? "You win!"
            : `${room.players.find(({ id }) => id === state.winnerId)?.nickname ?? "Player"} wins!`}
        </p>
      )}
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
              <Glyph name="camera" />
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
                  <div className="pool-turn-tile" data-own={ownTurn}>
                    <p className="pool-turn" aria-live="polite">
                      {shotPhase === "flight" || shotPhase === "hold"
                        ? "Shot about to roll"
                        : poolTurnText(room, playerId, state, !!playback)}
                    </p>
                    {target && (
                      <p className="pool-hint pool-target">
                        <span className="unseen">First contact · {target}</span>
                        <span aria-hidden="true">Hit</span>
                        {targets.length <= 7 && !state.isBreak ? (
                          targets.map((number) => (
                            <span key={number} aria-hidden="true">
                              <BallIcon number={number} />
                            </span>
                          ))
                        ) : (
                          <span aria-hidden="true">{target} first</span>
                        )}
                      </p>
                    )}
                    {showShotControls && (
                      <p className="pool-hint pool-help">
                        Drag the cloth to aim. Pull the cue back and let go to
                        shoot. V switches view.
                      </p>
                    )}
                    {canAim && (
                      <button
                        type="button"
                        className="room-button compact"
                        aria-keyshortcuts="V"
                        disabled={disabled}
                        onClick={togglePlanningView}
                      >
                        {view === "aim" ? "Overhead view (V)" : "Aim view (V)"}
                      </button>
                    )}
                  </div>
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
                    <SpinDial
                      tip={tip}
                      disabled={disabled}
                      onTip={(next) => setTip(next)}
                    />
                    <div className="pool-spin-sliders">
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
                    <div className="pool-meters">
                      <label className="pool-power">
                        <span>
                          Power{" "}
                          <span className="pool-value" aria-hidden="true">
                            {power}
                          </span>
                        </span>
                        <input
                          type="range"
                          min="1"
                          max="100"
                          value={power}
                          style={{ "--fill": `${power}%` } as CSSProperties}
                          aria-valuetext={`${power} percent`}
                          disabled={disabled}
                          onChange={(event) =>
                            setPower(event.currentTarget.valueAsNumber)
                          }
                        />
                      </label>
                      <div className="pool-aim">
                        <button
                          type="button"
                          aria-label="Aim a little left"
                          disabled={disabled}
                          onClick={() => changeAim(aim + 0.25)}
                        >
                          ‹
                        </button>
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
                        <button
                          type="button"
                          aria-label="Aim a little right"
                          disabled={disabled}
                          onClick={() => changeAim(aim - 0.25)}
                        >
                          ›
                        </button>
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
                        className="room-button primary large"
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
                    <Glyph name="text" />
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
