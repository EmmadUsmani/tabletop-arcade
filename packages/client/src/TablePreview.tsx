import { Canvas, useThree } from "@react-three/fiber";
import type { RoomPlayer } from "@tabletop-arcade/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { type Group, MathUtils, PerspectiveCamera } from "three";
import { BlackjackSurface } from "./BlackjackSurface";
import { BlackjackTable, SeatCamera } from "./BlackjackTable";
import type { BlackjackUpdates } from "./blackjackUpdates";
import { HomeTableControls } from "./HomeTableControls";
import { Card, ChipStack } from "./TablePieces";

function MenuTableCamera() {
  const {
    camera,
    invalidate,
    size: { width, height },
  } = useThree();

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    if (width <= 760) {
      const halfWidth = MathUtils.degToRad(28);
      const fit = 2 * Math.atan(Math.tan(halfWidth) / (width / height));
      camera.fov = Math.max(50, MathUtils.radToDeg(fit));
      camera.setViewOffset(width, height, 0, height * 0.15, width, height);
    } else {
      camera.fov = 50;
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, height, invalidate, width]);

  return null;
}

function PreviewPieces({
  interactive,
  onDraw,
}: {
  interactive: boolean;
  onDraw?: () => void;
}) {
  const pieces = useRef<Group>(null);

  return (
    <>
      <group ref={pieces}>
        <Card
          rank="A"
          suit="♠"
          color="#20231e"
          position={[-0.89, 0.042, 0.14]}
          angle={0.22}
          flippable={interactive}
        />
        <Card
          rank="K"
          suit="♥"
          color="#af3b39"
          position={[-0.02, 0.077, 0.28]}
          angle={-0.15}
          flippable={interactive}
          onDraw={onDraw}
        />
        <ChipStack
          position={[1.1, 0, -0.02]}
          count={4}
          color="#c35442"
          accent="#f2d0a0"
        />
        <ChipStack
          position={[1.75, 0, -0.22]}
          count={7}
          color="#c35442"
          accent="#f2d0a0"
        />
        <ChipStack
          position={[1.56, 0, 0.55]}
          count={interactive ? 1 : 2}
          color="#dab075"
          accent="#4d493c"
        />
        {interactive && (
          <ChipStack
            position={[2.13, 0, 0.6]}
            count={1}
            color="#dab075"
            accent="#4d493c"
          />
        )}
      </group>
      {interactive && <HomeTableControls root={pieces} />}
    </>
  );
}

export default function TablePreview({
  blackjack,
  inRoom = false,
  interactive = false,
  playerId,
  roomPlayers = [],
  onBet,
  onHit,
}: {
  blackjack?: BlackjackUpdates | null;
  inRoom?: boolean;
  interactive?: boolean;
  playerId?: string;
  roomPlayers?: RoomPlayer[];
  onBet?: () => void;
  onHit?: () => void;
}) {
  const [ready, setReady] = useState(false);
  const labelLayer = useRef<HTMLDivElement>(null);
  const onDraw = ready ? undefined : () => setReady(true);
  return (
    <>
      <Canvas
        aria-hidden="true"
        camera={{ position: [0, 5.5, 5.8], fov: inRoom ? 40 : 50 }}
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 1.5]}
        style={inRoom ? { pointerEvents: "inherit" } : undefined}
      >
        {!inRoom && <MenuTableCamera />}
        {inRoom && !blackjack && <SeatCamera angle={0} />}
        <BlackjackSurface onDraw={blackjack ? onDraw : undefined} />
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
          <PreviewPieces interactive={interactive} onDraw={onDraw} />
        )}
      </Canvas>
      {blackjack && (
        <div
          className="table-label-layer"
          ref={labelLayer}
          aria-hidden="true"
        />
      )}
      {!ready && <p className="preview-status">Loading 3D preview…</p>}
      {ready && interactive && (
        <p className="preview-controls">
          Drag felt to orbit · Click cards to flip · Drag cards or chips
        </p>
      )}
    </>
  );
}
