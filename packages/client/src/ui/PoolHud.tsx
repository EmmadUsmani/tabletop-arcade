import {
  type PoolRoomSnapshot,
  type PoolShotSummary,
  type PoolState,
  poolShotTargets,
} from "@tabletop-arcade/shared";
import { type PointerEvent, useEffect, useSyncExternalStore } from "react";
import type { PoolScene } from "../scenes/PoolScene";
import type { RoomAction } from "../useRooms";
import { Terminus } from "./Carriage";
import { icons } from "./icons";
import { Button, Icon, useTheatre } from "./kit";

const fouls: Record<PoolShotSummary["fouls"][number], string> = {
  scratch: "Scratch",
  "no-contact": "Hit nothing",
  "wrong-first-ball": "Wrong ball first",
  "illegal-break": "Weak break: pot one, or send four to the rails",
  "no-rail-or-pocket": "Nothing reached a rail",
  "ball-off-table": "Ball off the table",
};

function Ball({
  number,
  down = false,
  label = "",
}: {
  number: number;
  down?: boolean;
  label?: string;
}) {
  return (
    <img
      alt={label}
      className="ball"
      data-down={down}
      src={icons[`ball${number}`]}
      draggable={false}
    />
  );
}

function ballsFor(state: PoolState, id: string) {
  if (state.mode === "9-ball") return [];
  if (!state.solidsPlayerId) return [];
  const solids = state.solidsPlayerId === id;
  const group = Array.from(
    { length: 7 },
    (_, index) => index + (solids ? 1 : 9),
  );
  return [...group, 8];
}

function Rack({ room, state }: { room: PoolRoomSnapshot; state: PoolState }) {
  const up = new Set(state.balls.map(({ number }) => number));
  const nine = state.mode === "9-ball";
  const target = nine ? poolShotTargets(state)[0] : undefined;
  return (
    <section className="rack" aria-label="Scoreboard">
      {room.players
        .filter(({ id }) => state.playerIds.includes(id))
        .map((player) => {
          const balls = ballsFor(state, player.id);
          return (
            <div
              key={player.id}
              className="rack-row"
              data-active={state.turnId === player.id}
            >
              <Icon name={player.look} size={20} />
              <strong>{player.nickname}</strong>
              {balls.length > 0 && (
                <span
                  className="rack-balls"
                  role="img"
                  aria-label={`${balls.filter((n) => up.has(n)).length} balls left`}
                >
                  {balls.map((number) => (
                    <Ball key={number} number={number} down={!up.has(number)} />
                  ))}
                </span>
              )}
            </div>
          );
        })}
      {nine && target !== undefined && (
        <p className="rack-note">
          Next <Ball number={target} label={`${target} ball`} />
        </p>
      )}
      {!nine && !state.solidsPlayerId && (
        <p className="rack-note">Open table</p>
      )}
    </section>
  );
}

function Announcement({ summary }: { summary: PoolShotSummary }) {
  const potted = summary.pocketed.filter((number) => number !== 0);
  const foul = summary.fouls[0];
  return (
    <div className="ribbon" role="status" data-foul={!!foul}>
      <strong>
        {foul
          ? `Foul · ${fouls[foul]}`
          : potted.length
            ? `${summary.shooter} pots ${potted.length > 1 ? potted.length : "one"}`
            : `${summary.shooter} pots nothing`}
      </strong>
      {potted.length > 0 && (
        <span className="rack-balls">
          {potted.map((number) => (
            <Ball key={number} number={number} label={`${number} ball`} />
          ))}
        </span>
      )}
      {summary.groups && <span>{summary.groups}</span>}
      <span>{summary.next}</span>
    </div>
  );
}

export function PoolHud({
  room,
  playerId,
  act,
  disabled,
  scene,
  sendAim,
}: {
  room: PoolRoomSnapshot;
  playerId: string;
  act: (intent: RoomAction) => void;
  disabled: boolean;
  scene: PoolScene;
  sendAim?: (revision: number, shot: PoolScene["shared"]) => void;
}) {
  useSyncExternalStore(scene.subscribe, scene.snapshot);
  const theatre = useTheatre();
  const pool = room.pool;
  const state = pool?.state;
  const revision = pool?.revision ?? 0;
  const mine = scene.myTurn;

  useEffect(() => {
    scene.onShoot = (shot) => act({ type: "pool_shoot", revision, shot });
    scene.onPlace = (position) =>
      act({ type: "pool_place_cue", revision, position });
  }, [scene, act, revision]);

  // Everyone else sees the cue move while you line up.
  useEffect(() => {
    if (!sendAim || !mine) return;
    let sent = "";
    const timer = window.setInterval(() => {
      const shot = scene.shared;
      const text = JSON.stringify(shot);
      if (text === sent) return;
      sent = text;
      sendAim(revision, shot);
    }, 90);
    return () => window.clearInterval(timer);
  }, [sendAim, mine, revision, scene]);

  // Hide the arrow while down on the shot.
  useEffect(() => {
    theatre.canvas.parentElement?.setAttribute(
      "data-cursor",
      scene.canAim && scene.down
        ? "none"
        : scene.placing || scene.canAim
          ? "aim"
          : "",
    );
    return () => theatre.canvas.parentElement?.removeAttribute("data-cursor");
  });

  if (!state) return null;
  const { summary } = scene;
  const finished = room.status === "finished";
  const shooter = room.players.find(({ id }) => id === state.turnId);
  const targets = poolShotTargets(state);
  const aimAt =
    state.mode === "9-ball"
      ? `Hit the ${targets[0]} first`
      : state.solidsPlayerId
        ? targets[0] === 8 && targets.length === 1
          ? "Now the 8"
          : state.solidsPlayerId === state.turnId
            ? "You are solids"
            : "You are stripes"
        : state.isBreak
          ? ""
          : "Any solid or stripe";
  let caption = "";
  if (pool?.playback) caption = "";
  else if (mine && scene.placing)
    caption = state.isBreak
      ? "Set the cue ball behind the spot"
      : "Put the cue ball anywhere";
  else if (mine)
    caption = scene.pulling
      ? "Let go to shoot"
      : state.isBreak
        ? "Your break"
        : `Your shot${aimAt ? ` · ${aimAt}` : ""}`;
  else if (shooter && !summary)
    caption =
      shooter.kind === "human" && !shooter.connected
        ? `Waiting for ${shooter.nickname}`
        : `${shooter.nickname} is lining one up`;

  function setSpin(event: PointerEvent<HTMLButtonElement>) {
    if (event.type === "pointermove" && !event.buttons) return;
    const box = event.currentTarget.getBoundingClientRect();
    scene.spinTo(
      ((event.clientX - box.left) / box.width - 0.5) * 2.3,
      -((event.clientY - box.top) / box.height - 0.5) * 2.3,
    );
  }

  return (
    <>
      <Rack room={room} state={state} />
      {summary && !finished && <Announcement summary={summary} />}
      {mine && !scene.placing && (
        <aside className="cue-desk" aria-label="Cue">
          <button
            type="button"
            className="spin"
            aria-label="Spin"
            title="Click where the tip should strike"
            onPointerDown={setSpin}
            onPointerMove={setSpin}
            onDoubleClick={() => scene.spinTo(0, 0)}
          >
            <i
              style={{
                left: `${50 + scene.tip.x * 42}%`,
                top: `${50 - scene.tip.y * 42}%`,
              }}
            />
          </button>
          <label className="gauge">
            <span className="sr-only">Power</span>
            <input
              type="range"
              min="5"
              max="100"
              value={Math.round(
                (scene.pulling ? scene.power : scene.setting) * 100,
              )}
              onChange={(event) => {
                scene.setting = event.currentTarget.valueAsNumber / 100;
                event.currentTarget.blur();
                scene.spinTo(scene.tip.x, scene.tip.y);
              }}
            />
            <PowerBar scene={scene} />
          </label>
        </aside>
      )}
      {!finished && (
        <section className="bar" aria-label="Your shot">
          {caption && !(scene.down && scene.pulling) && (
            <p className="caption" role="status" data-loud={mine}>
              {caption}
            </p>
          )}
          {mine && !scene.pulling && (
            <div className="bar-actions">
              {scene.placing ? (
                <Button
                  kind="go"
                  disabled={disabled || !scene.legalSpot}
                  hint="Enter"
                  onClick={() => scene.confirmSpot()}
                >
                  Set it down
                </Button>
              ) : (
                <>
                  <Button
                    aria-pressed={scene.down}
                    hint="Space"
                    onClick={() => scene.getDown(!scene.down)}
                  >
                    {scene.down ? "Stand up" : "Get down"}
                  </Button>
                  {scene.canPlace && (
                    <Button onClick={() => scene.pickUp()}>
                      Move the cue ball
                    </Button>
                  )}
                  <Button
                    kind="warm"
                    disabled={disabled}
                    hint="Enter"
                    onClick={() => scene.shoot(scene.setting)}
                  >
                    Shoot
                  </Button>
                </>
              )}
            </div>
          )}
        </section>
      )}
      {finished && (
        <Terminus
          room={room}
          playerId={playerId}
          act={act}
          disabled={disabled}
          title={
            state.winnerId === playerId
              ? "You win the rack"
              : `${room.players.find(({ id }) => id === state.winnerId)?.nickname ?? "Nobody"} wins the rack`
          }
          rows={[...room.players]
            .sort(
              (a, b) =>
                Number(b.id === state.winnerId) -
                Number(a.id === state.winnerId),
            )
            .map((player) => ({
              id: player.id,
              name: player.nickname,
              score: player.id === state.winnerId ? "Winner" : "",
              place: player.id === state.winnerId ? 1 : 2,
            }))}
        />
      )}
      <table className="sr-only">
        <caption>
          Ball positions in centimetres from the head and right cushions
        </caption>
        <tbody>
          {state.balls.map(({ number, position }) => (
            <tr key={number}>
              <th scope="row">{number === 0 ? "Cue" : number}</th>
              <td>{(position.x * 100).toFixed(1)}</td>
              <td>{(position.y * 100).toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** Twelve lamps, lit up to the power on the cue. */
function PowerBar({ scene }: { scene: PoolScene }) {
  useEffect(() => {
    let frame = 0;
    let shown = -1;
    const bar = document.querySelector<HTMLElement>(".power");
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const next = Math.round(
        (scene.pulling ? scene.power : scene.setting) * 12,
      );
      if (next === shown || !bar) return;
      shown = next;
      for (const [index, lamp] of [...bar.children].entries())
        lamp.toggleAttribute("data-on", 12 - index <= next);
      bar.toggleAttribute("data-live", scene.pulling);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [scene]);
  return (
    <span className="power" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <i key={`lamp-${12 - index}`} />
      ))}
    </span>
  );
}
