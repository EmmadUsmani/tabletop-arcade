import { debugPath } from "@tabletop-arcade/shared";
import { lazy, useEffect } from "react";
import { AirHockeyRoom } from "./AirHockeyRoom";
import { DebugGameList } from "./DebugGameList";
import { PoolRoom } from "./PoolRoom";
import { RoomEntry, RoomView } from "./Rooms";
import { ScenePreview } from "./ScenePreview";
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
    membership,
    moveMallet,
    notice,
    restoring,
    rooms,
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
      return <PoolRoom key={room.code} room={room} {...viewProps} />;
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

  const home = !debug;
  const interactive = home && !restoring;

  return (
    <div className={home ? "home-screen" : "arcade"}>
      <header className="masthead">
        <span aria-hidden="true" className="arcade-mark">
          ◆
        </span>
        <span>Tabletop Arcade</span>
        {connectionStatus}
      </header>

      <main className={home ? "home-main" : "hero"}>
        {restoring ? (
          <p className="seat-restoring">Rejoining your seat…</p>
        ) : debug && !invite ? (
          <DebugGameList disabled={disabled} notice={notice} act={act} />
        ) : (
          <RoomEntry
            act={(intent) => void act(intent)}
            debug={debug}
            invite={invite}
            disabled={disabled}
            notice={notice}
            rooms={rooms}
            browserError={browserError}
          />
        )}
        <figure
          className={home ? "home-scene" : "preview"}
          aria-label={home ? "Interactive table" : undefined}
          aria-labelledby={home ? undefined : "table-caption"}
        >
          <div className="preview-scene">
            <ScenePreview>
              <TablePreview interactive={interactive} />
            </ScenePreview>
          </div>
          {!home && (
            <figcaption id="table-caption">3D table preview</figcaption>
          )}
        </figure>
      </main>
    </div>
  );
}
