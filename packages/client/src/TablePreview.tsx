import { Canvas } from "@react-three/fiber";
import type { RoomPlayer } from "@tabletop-arcade/shared";
import { useRef, useState } from "react";
import { BlackjackPreviewPieces } from "./BlackjackPreviewPieces";
import { BlackjackSurface } from "./BlackjackSurface";
import { BlackjackTable, SeatCamera } from "./BlackjackTable";
import type { BlackjackUpdates } from "./blackjackUpdates";
import { MenuTableCamera } from "./MenuTableCamera";
import { useBlackjackLabelLayout } from "./useBlackjackLabelLayout";

export default function TablePreview({
  blackjack,
  inRoom = false,
  playerId,
  roomPlayers = [],
  onBet,
  onHit,
}: {
  blackjack?: BlackjackUpdates | null;
  inRoom?: boolean;
  playerId?: string;
  roomPlayers?: RoomPlayer[];
  onBet?: () => void;
  onHit?: () => void;
}) {
  const [ready, setReady] = useState(false);
  const labelLayer = useRef<HTMLDivElement>(null);
  useBlackjackLabelLayout(labelLayer, Boolean(blackjack));
  const onDraw = ready ? undefined : () => setReady(true);
  return (
    <>
      {blackjack && (
        <div
          className="table-label-layer"
          ref={labelLayer}
          aria-hidden="true"
        />
      )}
      <Canvas
        aria-hidden="true"
        camera={{ position: [0, 5.5, 5.8], fov: inRoom ? 40 : 50 }}
        shadows="percentage"
        frameloop={
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "demand"
            : "always"
        }
        dpr={[1, 1.5]}
        style={inRoom ? { pointerEvents: "inherit" } : undefined}
      >
        {!inRoom && <MenuTableCamera />}
        {inRoom && !blackjack && <SeatCamera angle={0} />}
        <BlackjackSurface
          count={blackjack?.current.players.length}
          onDraw={blackjack ? onDraw : undefined}
        />
        {blackjack ? (
          <BlackjackTable
            updates={blackjack}
            playerId={playerId}
            roomPlayers={roomPlayers}
            labelLayer={labelLayer}
            onBet={onBet}
            onHit={onHit}
          />
        ) : (
          <BlackjackPreviewPieces interactive={false} onDraw={onDraw} />
        )}
      </Canvas>
      {!ready && <p className="preview-status">Loading 3D preview…</p>}
    </>
  );
}
