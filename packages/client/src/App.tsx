import { debugPath } from "@tabletop-arcade/shared";
import { Component, lazy, type ReactNode, Suspense } from "react";
import { DebugGameList } from "./DebugGameList";
import { RoomEntry, RoomView } from "./Rooms";
import type { ConnectionStatus } from "./transport";
import { useRooms } from "./useRooms";

const TablePreview = lazy(() => import("./TablePreview"));

const connectionLabels: Record<ConnectionStatus, string> = {
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
};

class PreviewBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <p className="preview-status preview-unavailable">
          3D preview unavailable.
        </p>
      );
    }

    return this.props.children;
  }
}

export function App() {
  const { pathname } = window.location;
  const debug = pathname === debugPath || pathname === `${debugPath}/`;
  const {
    act,
    browserError,
    busy,
    connection,
    invite,
    membership,
    notice,
    restoring,
    rooms,
  } = useRooms(debug);
  const disabled = connection !== "connected" || busy;
  const connectionStatus = (
    <span className="connection-status" data-status={connection} role="status">
      {connectionLabels[connection]}
    </span>
  );

  if (membership) {
    const { room, playerId, blackjack } = membership;
    return (
      <main className="room-screen">
        <figure className="room-scene" aria-label="Blackjack table">
          <PreviewBoundary>
            <Suspense
              fallback={<p className="preview-status">Loading 3D preview…</p>}
            >
              <TablePreview
                inRoom
                blackjack={blackjack}
                playerId={playerId}
                fastMotion={
                  debug &&
                  new URLSearchParams(window.location.search).get(
                    "table-motion",
                  ) === "fast"
                }
              />
            </Suspense>
          </PreviewBoundary>
        </figure>
        <RoomView
          room={room}
          playerId={playerId}
          act={act}
          disabled={disabled}
          notice={notice}
          connectionStatus={connectionStatus}
        />
      </main>
    );
  }

  const homeTable = !debug && !invite && !restoring;

  return (
    <div className="arcade">
      <header className="masthead">
        <span aria-hidden="true" className="arcade-mark">
          ◆
        </span>
        <span>Tabletop Arcade</span>
        {connectionStatus}
      </header>

      <main className="hero">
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
          className={homeTable ? "preview preview-interactive" : "preview"}
          aria-label={homeTable ? "Interactive table" : undefined}
          aria-labelledby={homeTable ? undefined : "table-caption"}
        >
          <div className="preview-scene">
            <PreviewBoundary>
              <Suspense
                fallback={<p className="preview-status">Loading 3D preview…</p>}
              >
                <TablePreview
                  key={homeTable ? "home" : "preview"}
                  interactive={homeTable}
                />
              </Suspense>
            </PreviewBoundary>
          </div>
          {!homeTable && (
            <figcaption id="table-caption">3D table preview</figcaption>
          )}
        </figure>
      </main>
    </div>
  );
}
