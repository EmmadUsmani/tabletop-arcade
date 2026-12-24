import { Canvas } from "@react-three/fiber";
import type { RoomPlayer } from "@tabletop-arcade/shared";
import { useRef, useState } from "react";
import { NeutralToneMapping } from "three";
import { BlackjackPreviewPieces } from "./BlackjackPreviewPieces";
import { BlackjackSurface, blackjackFloor } from "./BlackjackSurface";
import { BlackjackTable, SeatedPawn } from "./BlackjackTable";
import { seatAngles } from "./blackjackLayout";
import type { BlackjackUpdates } from "./blackjackUpdates";
import { Pawn, useLife } from "./design/Pawn";
import { BlackjackSet } from "./design/SetPieces";
import { StagedCamera } from "./design/StagedCamera";
import { World } from "./design/World";
import { MenuTableCamera } from "./MenuTableCamera";
import { useBlackjackLabelLayout } from "./useBlackjackLabelLayout";

/** Before the first deal, the pieces already sit where their players will. */
function WaitingSeats({
  players,
  playerId,
}: {
  players: RoomPlayer[];
  playerId?: string;
}) {
  useLife(true);
  return (
    <>
      <Pawn
        color="#ffffff"
        hat="dealer"
        hatColor="#1f1140"
        position={[0, blackjackFloor + 0.4, -4.7]}
        scale={2.7}
        phase={5}
        shadow="#a01528"
      />
      {players.map(({ id }, index) => (
        <SeatedPawn
          key={id}
          seat={index}
          angle={seatAngles[index] ?? 0}
          mood={id === playerId ? "think" : "idle"}
        />
      ))}
    </>
  );
}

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
        camera={{ position: [0, 6.6, 13], fov: 40, far: 160 }}
        gl={{ toneMapping: NeutralToneMapping }}
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 1.5]}
        style={inRoom ? { pointerEvents: "inherit" } : undefined}
      >
        {!inRoom && <MenuTableCamera />}
        {inRoom && !blackjack && (
          <StagedCamera
            position={[0, 9.4, 15.6]}
            target={[0, -0.2, -0.6]}
            fov={34}
          />
        )}
        <World game="blackjack" floor={blackjackFloor} />
        <BlackjackSet floor={blackjackFloor} />
        <BlackjackSurface onDraw={blackjack ? onDraw : undefined} />
        {inRoom && !blackjack && (
          <WaitingSeats players={roomPlayers} playerId={playerId} />
        )}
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
