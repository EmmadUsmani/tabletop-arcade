import {
  debugPath,
  type RoomGame,
  roomGameLabels,
} from "@tabletop-arcade/shared";
import { lazy, useEffect, useState } from "react";
import { AirHockeyRoom } from "./AirHockeyRoom";
import { DebugGameList } from "./DebugGameList";
import { HomePlayMenu, Mark } from "./HomePlayMenu";
import { PoolRoom } from "./PoolRoom";
import { RoomEntry, RoomView } from "./Rooms";
import { ScenePreview } from "./ScenePreview";
import { SoloEntry } from "./SoloEntry";
import { enableSoundOnClick } from "./sound";
import type { ConnectionStatus } from "./transport";
import { useBlackjackControls } from "./useBlackjackControls";
import { useRooms } from "./useRooms";

const TablePreview = lazy(() => import("./TablePreview"));
const HomePreview = lazy(() => import("./Showroom"));

const connectionLabels: Record<ConnectionStatus, string> = {
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
};

export function App() {
  const [mode, setMode] = useState<"solo" | "multiplayer" | "join">();
  const [game, setGame] = useState<RoomGame>("pool");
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

  const home = !debug && !invite;
  const backdropGame = invite ? "blackjack" : game;

  return (
    <div className="menu-screen" data-home-game={home ? game : undefined}>
      <header className="club-header">
        <Mark />
        <strong>Tabletop Arcade</strong>
        {connectionStatus}
        {home && !mode && (
          <button type="button" onClick={() => setMode("join")}>
            Join room <span>↗</span>
          </button>
        )}
      </header>

      <main className="menu-main">
        {restoring ? (
          <p className="seat-restoring">Rejoining your seat…</p>
        ) : debug && !invite ? (
          <DebugGameList disabled={disabled} notice={notice} act={act} />
        ) : invite || mode === "multiplayer" || mode === "join" ? (
          <RoomEntry
            initialJoin={mode === "join"}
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
        ) : mode === "solo" ? (
          <SoloEntry
            act={act}
            disabled={disabled}
            notice={notice}
            game={game}
            onGameChange={setGame}
            onBack={() => setMode(undefined)}
          />
        ) : (
          <HomePlayMenu
            disabled={disabled}
            quick={() =>
              void act({
                type: "create_solo_room",
                nickname: "Me",
                settings:
                  game === "blackjack"
                    ? { game, cpuCount: 2, hands: 5, autoStand: false }
                    : { game, cpuCount: 1 },
              })
            }
            game={game}
            selectGame={setGame}
            selectMode={setMode}
            notice={notice}
          />
        )}
        <figure
          className="menu-scene"
          aria-label={
            debug
              ? "Table backdrop"
              : `${roomGameLabels[backdropGame]} table backdrop`
          }
        >
          <div className="preview-scene">
            <ScenePreview>
              {debug ? <TablePreview /> : <HomePreview game={backdropGame} />}
            </ScenePreview>
          </div>
        </figure>
      </main>
    </div>
  );
}
