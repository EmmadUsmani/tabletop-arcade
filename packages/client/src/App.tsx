import {
  debugPath,
  type RoomGame,
  roomGameLabels,
} from "@tabletop-arcade/shared";
import { lazy, useEffect, useState } from "react";
import { AirHockeyRoom } from "./AirHockeyRoom";
import { DebugGameList } from "./DebugGameList";

import { PoolRoom } from "./PoolRoom";
import { RoomEntry, RoomView } from "./Rooms";
import { ScenePreview } from "./ScenePreview";
import { SoloEntry } from "./SoloEntry";
import { enableSoundOnClick } from "./sound";
import type { ConnectionStatus } from "./transport";
import { useBlackjackControls } from "./useBlackjackControls";
import { useRooms } from "./useRooms";

const TablePreview = lazy(() => import("./TablePreview"));

const connectionLabels: Record<ConnectionStatus, string> = {
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
};

export function App() {
  const [mode, setMode] = useState<"solo" | "multiplayer" | "join">();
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

  const home = !debug && !invite && !mode && !restoring;
  return (
    <div className="club">
      <header className="clubhead">
        <strong>
          <i aria-hidden="true">♠</i> TABLETOP <em>ARCADE</em>
        </strong>
        {connectionStatus}
        {home && (
          <button type="button" onClick={() => setMode("join")}>
            Join a room <span>↗</span>
          </button>
        )}
      </header>
      {home ? (
        <main className="floor">
          {(["blackjack", "pool", "air_hockey"] as const).map((id, i) => (
            <article key={id} data-id={id}>
              <div className="poster" />
              <div className="plate">
                0{i + 1} <span />{" "}
                {["1–7 players", "2–6 players", "2 players"][i]}
              </div>
              <div className="cover">
                <small>
                  {
                    [
                      "Dealer stands on 17",
                      "8-ball  /  9-ball",
                      "First to seven",
                    ][i]
                  }
                </small>
                <h1>{roomGameLabels[id]}</h1>
                <div className="playline">
                  <button
                    disabled={disabled}
                    type="button"
                    aria-label={`Play ${roomGameLabels[id]} against CPU`}
                    onClick={() => {
                      setGame(id);
                      act({
                        type: "create_solo_room",
                        nickname: "Me",
                        settings:
                          id === "blackjack"
                            ? {
                                game: id,
                                hands: 5,
                                autoStand: false,
                                cpuCount: 1,
                              }
                            : { game: id, cpuCount: 1 },
                      });
                    }}
                  >
                    ▶ Play CPU
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGame(id);
                      setMode("multiplayer");
                    }}
                  >
                    Host room
                  </button>
                  <button
                    type="button"
                    title="Solo settings"
                    aria-label={`${roomGameLabels[id]} solo settings`}
                    onClick={() => {
                      setGame(id);
                      setMode("solo");
                    }}
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path d="M2 7h5m4 0h11M2 17h11m4 0h5" />
                      <circle cx="9" cy="7" r="2.5" />
                      <circle cx="15" cy="17" r="2.5" />
                    </svg>
                  </button>
                </div>
              </div>
            </article>
          ))}
          {notice && (
            <p role="alert" className="clubnotice">
              {notice}
            </p>
          )}
        </main>
      ) : (
        <main className="menu-main">
          {restoring ? (
            <p className="seat-restoring">Rejoining your seat…</p>
          ) : debug && !invite ? (
            <DebugGameList disabled={disabled} notice={notice} act={act} />
          ) : invite || mode === "multiplayer" || mode === "join" ? (
            <RoomEntry
              joinFirst={mode === "join"}
              act={(intent) => void act(intent)}
              debug={debug}
              invite={invite}
              disabled={disabled}
              notice={notice}
              rooms={rooms}
              browserError={browserError}
              game={game}
              onGameChange={setGame}
              onBack={() => setMode(undefined)}
            />
          ) : (
            <SoloEntry
              act={act}
              disabled={disabled}
              notice={notice}
              game={game}
              onGameChange={setGame}
              onBack={() => setMode(undefined)}
            />
          )}
        </main>
      )}
    </div>
  );
}
