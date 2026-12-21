import { Canvas, useThree } from "@react-three/fiber";
import type { RoomPlayer } from "@tabletop-arcade/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { type Group, MathUtils, PerspectiveCamera } from "three";
import { BlackjackTable, SeatCamera } from "./BlackjackTable";
import type { BlackjackUpdates } from "./blackjackUpdates";
import { HomeTableControls } from "./HomeTableControls";
import { feltRadius, tableScale } from "./homeTableMotion";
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

function TableSurface({ onDraw }: { onDraw?: () => void }) {
  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight
        castShadow
        position={[-3, 6, 3]}
        intensity={2.3}
        color="#fff0cd"
        shadow-mapSize={[1024, 1024]}
        shadow-normalBias={0.015}
      />
      <group scale={[tableScale.x, 1, tableScale.z]}>
        <mesh position={[0, -0.26, 0]} receiveShadow>
          <cylinderGeometry args={[3.58, 3.46, 0.37, 96]} />
          <meshStandardMaterial color="#502c1e" roughness={0.67} />
        </mesh>
        <mesh position={[0, -0.05, 0]} onAfterRender={onDraw} receiveShadow>
          <cylinderGeometry args={[feltRadius, feltRadius, 0.1, 96]} />
          <meshStandardMaterial color="#245746" roughness={1} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.48, 0.12, 12, 96]} />
          <meshStandardMaterial color="#926044" roughness={0.52} />
        </mesh>
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.19, 3.206, 96]} />
          <meshStandardMaterial color="#84a88b" roughness={1} />
        </mesh>
      </group>
    </>
  );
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
        <TableSurface onDraw={blackjack ? onDraw : undefined} />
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
