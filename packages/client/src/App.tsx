import {
  debugPath,
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { lazy, useEffect, useState } from "react";
import { AirHockeyRoom } from "./AirHockeyRoom";
import { DebugGameList } from "./DebugGameList";
import { HomePlayMenu } from "./HomePlayMenu";
import { PoolRoom } from "./PoolRoom";
import { RoomEntry, RoomView } from "./Rooms";
import { ScenePreview } from "./ScenePreview";
import { SoloEntry } from "./SoloEntry";
import { enableSoundOnClick } from "./sound";
import type { ConnectionStatus } from "./transport";
import { useBlackjackControls } from "./useBlackjackControls";
import { useRooms } from "./useRooms";

const TablePreview = lazy(() => import("./TablePreview"));
const Festival = lazy(() => import("./Festival"));

const connectionLabels: Record<ConnectionStatus, string> = {
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
};

export function App() {
  const [mode, setMode] = useState<"solo" | "multiplayer" | "join">();
  const [hover, setHover] = useState(-1);
  const [game, setGame] = useState<RoomGame>("blackjack");
  useEffect(() => {
    document.addEventListener("click", enableSoundOnClick, true);
    return () =>
      document.removeEventListener("click", enableSoundOnClick, true);
  }, []);

  const { pathname } = window.location;
  const debug = pathname === debugPath || pathname === `${debugPath}/`;
  const {
    act,
    browserError,
    busy,
    connection,
    invite,
    localTimeForServerTime,
    membership,
    moveMallet,
    notice,
    restoring,
    rooms,
    sendPoolAim,
  } = useRooms(debug);
  const disabled = connection !== "connected" || busy;
  const blackjackControls = useBlackjackControls(
    membership?.room.game === "blackjack" ? membership.room : undefined,
    membership?.playerId,
    disabled,
    act,
  );
  const connectionStatus = (
    <span className="connection-status" data-status={connection} role="status">
      {connectionLabels[connection]}
    </span>
  );

  const joined = !!membership;
  useEffect(() => {
    if (joined) setMode(undefined);
  }, [joined]);
  if (membership) {
    const { room, playerId, blackjack } = membership;
    const viewProps = {
      playerId,
      act,
      blackjackControls,
      disabled,
      notice,
      connectionStatus,
    };
    if (room.status === "waiting")
      return (
        <main className="room-screen">
          <figure className="room-scene" aria-label="Waiting at the festival">
            <ScenePreview>
              <Festival
                focus={roomGameSchema.options.indexOf(room.game)}
                hover={-1}
              />
            </ScenePreview>
          </figure>
          <RoomView room={room} {...viewProps} />
        </main>
      );
    if (room.game === "pool")
      return (
        <PoolRoom
          key={room.code}
          room={room}
          localTimeForServerTime={localTimeForServerTime}
          sendAim={connection === "connected" ? sendPoolAim : undefined}
          {...viewProps}
        />
      );
    if (room.game === "air_hockey")
      return (
        <AirHockeyRoom
          key={room.code}
          room={room}
          updates={membership.airHockey}
          moveMallet={moveMallet}
          {...viewProps}
        />
      );
    return (
      <main className="room-screen">
        <figure className="room-scene" aria-label="Blackjack table">
          <ScenePreview>
            <TablePreview
              inRoom
              blackjack={blackjack}
              roomPlayers={room.players}
              playerId={playerId}
              onBet={blackjackControls.onBet}
              onHit={blackjackControls.onHit}
            />
          </ScenePreview>
        </figure>
        <RoomView room={room} {...viewProps} />
      </main>
    );
  }

  const home = !invite && !mode && !debug;
  const focus = home ? -1 : roomGameSchema.options.indexOf(game);
  return (
    <div className="menu-screen" data-home-game={home ? game : undefined}>
      <main className="menu-main">
        <figure className="menu-scene" aria-label="Festival river">
          <ScenePreview>
            <Festival focus={focus} hover={home ? hover : -1} />
          </ScenePreview>
        </figure>
        <div className="river-tools">
          {connectionStatus}
          {home && (
            <button
              className="room-button"
              type="button"
              onClick={() => setMode("join")}
            >
              Join room <span aria-hidden="true">↗</span>
            </button>
          )}
        </div>
        {restoring ? (
          <p className="seat-restoring">Rejoining your seat…</p>
        ) : debug && !invite ? (
          <DebugGameList disabled={disabled} notice={notice} act={act} />
        ) : home ? (
          <HomePlayMenu
            notice={notice}
            hover={setHover}
            open={(g) => {
              setGame(g);
              setHover(-1);
              setMode("solo");
            }}
          />
        ) : (
          <section className="ticket">
            {!invite && (
              <>
                <button
                  type="button"
                  className="back-link"
                  onClick={() => setMode(undefined)}
                >
                  ‹ All games
                </button>
                <h1>{mode === "join" ? "Join room" : roomGameLabels[game]}</h1>
                {mode !== "join" && (
                  <div className="tabs">
                    <button
                      type="button"
                      aria-pressed={mode === "solo"}
                      onClick={() => setMode("solo")}
                    >
                      Single player
                    </button>
                    <button
                      type="button"
                      aria-pressed={mode === "multiplayer"}
                      onClick={() => setMode("multiplayer")}
                    >
                      Host room
                    </button>
                  </div>
                )}
              </>
            )}
            {mode === "solo" && !invite ? (
              <SoloEntry
                act={act}
                disabled={disabled}
                notice={notice}
                game={game}
                onGameChange={setGame}
              />
            ) : (
              <RoomEntry
                act={(intent) => void act(intent)}
                debug={debug}
                invite={invite}
                joining={mode === "join"}
                disabled={disabled}
                notice={notice}
                rooms={rooms}
                browserError={browserError}
                game={game}
                onGameChange={setGame}
              />
            )}
          </section>
        )}
      </main>
    </div>
  );
}
