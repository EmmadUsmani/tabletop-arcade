import { Component, lazy, type ReactNode, Suspense } from "react";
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
      return <p className="preview-status">3D preview unavailable.</p>;
    }

    return this.props.children;
  }
}

export function App() {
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
  } = useRooms();
  const disabled = connection !== "connected" || busy;

  return (
    <div className="arcade">
      <header className="masthead">
        <span aria-hidden="true" className="arcade-mark">
          ◆
        </span>
        <span>Tabletop Arcade</span>
        <span
          className="connection-status"
          data-status={connection}
          role="status"
        >
          {connectionLabels[connection]}
        </span>
      </header>

      <main className="hero">
        {membership ? (
          <RoomView
            room={membership.room}
            playerId={membership.playerId}
            leave={() => void act({ type: "leave_room" })}
            disabled={disabled}
            notice={notice}
          />
        ) : restoring ? (
          <p className="seat-restoring">Rejoining your seat…</p>
        ) : (
          <RoomEntry
            act={(intent) => void act(intent)}
            invite={invite}
            disabled={disabled}
            notice={notice}
            rooms={rooms}
            browserError={browserError}
          />
        )}
        <figure className="preview">
          <div className="preview-scene">
            <PreviewBoundary>
              <Suspense
                fallback={<p className="preview-status">Loading 3D preview…</p>}
              >
                <TablePreview />
              </Suspense>
            </PreviewBoundary>
          </div>
          <figcaption>3D table preview</figcaption>
        </figure>
      </main>
    </div>
  );
}
