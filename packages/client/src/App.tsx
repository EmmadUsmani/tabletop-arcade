import { debugPath, type RoomGame } from "@tabletop-arcade/shared";
import { lazy, useEffect, useState } from "react";
import { AirHockeyRoom } from "./AirHockeyRoom";
import { DebugGameList } from "./DebugGameList";
import { HomePlayMenu } from "./HomePlayMenu";
import { PoolRoom } from "./PoolRoom";
import { RoomEntry, RoomView } from "./Rooms";
import { ScenePreview } from "./ScenePreview";
import { readNickname, SoloEntry } from "./SoloEntry";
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
  const [director, setDirector] = useState(true);
  const [mode, setMode] = useState<"solo" | "multiplayer" | "browse">();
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
              director={director}
              inRoom
              blackjack={blackjack}
              roomPlayers={room.players}
              playerId={playerId}
              onBet={blackjackControls.onBet}
              onHit={blackjackControls.onHit}
            />
          </ScenePreview>
        </figure>
        <RoomView
          room={room}
          {...viewProps}
          gameTools={
            blackjack &&
            blackjack.current.players.length <= 3 && (
              <button
                type="button"
                className="room-button compact director"
                aria-pressed={director}
                title="Move closer to your hand during your turn"
                onClick={() => setDirector(!director)}
              >
                Close-ups {director ? "on" : "off"}
              </button>
            )
          }
        />
      </main>
    );
  }

  const home = !debug && !invite;
  const gallery = home && !mode && !restoring;
  function open(choice: RoomGame, next: "solo" | "multiplayer") {
    setGame(choice);
    setMode(next);
  }

  return (
    <div
      className="menu-screen"
      data-gallery={gallery}
      data-home-game={home ? game : undefined}
    >
      <header className="masthead">
        <svg
          viewBox="0 0 46 36"
          width="46"
          height="36"
          aria-hidden="true"
          fill="currentColor"
        >
          <path d="M12 2h32l-4 9H8zM7 14h12l-9 20H0zM22 14h12l-9 20H13z" />
        </svg>
        Tabletop Arcade
        {connectionStatus}
        {gallery && (
          <button
            type="button"
            aria-label="Room browser"
            onClick={() => setMode("browse")}
          >
            Room browser <span aria-hidden="true">↗</span>
          </button>
        )}
      </header>

      <main className="menu-main">
        {restoring ? (
          <p className="seat-restoring">Rejoining your seat…</p>
        ) : debug && !invite ? (
          <DebugGameList disabled={disabled} notice={notice} act={act} />
        ) : invite || mode === "browse" || mode === "multiplayer" ? (
          <RoomEntry
            initialBrowse={mode === "browse"}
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
            open={open}
            notice={notice}
            disabled={disabled}
            play={(choice) => {
              setGame(choice);
              void act({
                type: "create_solo_room",
                nickname: readNickname() || "Me",
                settings:
                  choice === "blackjack"
                    ? { game: choice, cpuCount: 1, hands: 5, autoStand: false }
                    : { game: choice, cpuCount: 1 },
              });
            }}
          />
        )}
        {debug && (
          <figure className="menu-scene" aria-label="Table backdrop">
            <div className="preview-scene">
              <ScenePreview>
                <TablePreview />
              </ScenePreview>
            </div>
          </figure>
        )}
        {!debug && !gallery && (
          <div
            className="cover"
            style={{
              backgroundImage: `url(/club/${invite || mode === "browse" ? "lounge" : game}.webp)`,
            }}
          />
        )}
      </main>
    </div>
  );
}
