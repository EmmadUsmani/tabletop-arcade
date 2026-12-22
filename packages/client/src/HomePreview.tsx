import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  createAirHockey,
  createPoolGame,
  poolTable,
  type RoomGame,
} from "@tabletop-arcade/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { AirHockeyRink } from "./AirHockeyRink";
import { BlackjackPreviewPieces } from "./BlackjackPreviewPieces";
import { BlackjackSurface } from "./BlackjackSurface";
import {
  type HomeTablePose,
  homeTableFlightMs,
  homeTablePose,
  homeTableStations,
  sampleHomeTableFlight,
} from "./homeTableFlight";
import { MenuTableCamera } from "./MenuTableCamera";
import { PoolBallModel, PoolCueModel, poolKeyLight } from "./PoolPieces";
import PoolTable from "./PoolTable";

const previewCue = { x: 0.99, y: poolTable.width / 2 };
const rack = createPoolGame(["one", "two"], () => 0.35).balls.map((ball) =>
  ball.number === 0 ? { ...ball, position: previewCue } : ball,
);
const hockey = createAirHockey();
const neutral = { x: 0, y: 0 };

function PoolBackdrop({ onDraw }: { onDraw?: () => void }) {
  return (
    <>
      <hemisphereLight args={["#fff4d9", "#61594a", 1.58]} />
      <directionalLight
        color="#fff0d4"
        intensity={2.15}
        position={[poolKeyLight.x, poolKeyLight.y, poolKeyLight.z]}
      />
      <group
        position={homeTableStations.pool}
        rotation={[0, -0.24, 0]}
        scale={2.8}
      >
        <group position={[-poolTable.length / 2, 0, poolTable.width / 2]}>
          <PoolTable onDraw={onDraw} showFloor={false} />
          {rack.map((ball) => (
            <PoolBallModel key={ball.number} {...ball} />
          ))}
          <PoolCueModel
            position={previewCue}
            shot={{ direction: { x: 1, y: 0 }, power: 0.2, tipOffset: neutral }}
            showSpin={false}
          />
        </group>
      </group>
    </>
  );
}

function AirHockeyBackdrop({ onDraw }: { onDraw?: () => void }) {
  return (
    <>
      <ambientLight intensity={1.5} />
      <directionalLight position={[-2, 4, 3]} intensity={2} />
      <group
        position={homeTableStations.air_hockey}
        rotation={[0, 1.21, 0]}
        scale={3.25}
      >
        <AirHockeyRink onDraw={onDraw} />
        <AirHockeyPuck position={hockey.puck} />
        <AirHockeyMallet position={hockey.mallets[0]} seat={0} />
        <AirHockeyMallet position={hockey.mallets[1]} seat={1} />
      </group>
    </>
  );
}

interface TableFlight {
  from: HomeTablePose;
  to: HomeTablePose;
  game: RoomGame;
  startedAt: number | undefined;
}

function HomeTableCamera({
  game,
  showTable,
  parkAt,
}: {
  game: RoomGame;
  showTable: (game: RoomGame) => void;
  parkAt: (game: RoomGame | undefined) => void;
}) {
  const { camera, invalidate } = useThree();
  const [pose] = useState(() => homeTablePose(game));
  const [motion] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)"),
  );
  const requested = useRef<RoomGame>(undefined);
  const visible = useRef(game);
  const flight = useRef<TableFlight>(undefined);

  useLayoutEffect(() => {
    const previous = requested.current;
    if (previous === game) return;
    requested.current = game;
    const destination = homeTablePose(game);
    if (!previous || motion.matches) {
      camera.position.copy(destination.position);
      pose.target.copy(destination.target);
      camera.lookAt(pose.target);
      flight.current = undefined;
      visible.current = game;
      showTable(game);
      parkAt(game);
    } else {
      flight.current = {
        from: {
          position: camera.position.clone(),
          target: pose.target.clone(),
        },
        to: destination,
        game,
        startedAt: undefined,
      };
      parkAt(undefined);
    }
    invalidate();
  }, [camera, game, invalidate, motion, parkAt, pose, showTable]);

  useFrame(() => {
    const current = flight.current;
    if (!current) return;
    const now = performance.now();
    current.startedAt ??= now;
    const progress = motion.matches
      ? 1
      : Math.min(1, (now - current.startedAt) / homeTableFlightMs);
    sampleHomeTableFlight(current.from, current.to, progress, pose);
    camera.position.copy(pose.position);
    camera.lookAt(pose.target);

    // The outgoing table leaves first. Only one set of models is ever mounted.
    if (progress >= 0.5 && visible.current !== current.game) {
      visible.current = current.game;
      showTable(current.game);
    }
    if (progress === 1) {
      flight.current = undefined;
      parkAt(current.game);
    } else {
      invalidate();
    }
  });

  return <MenuTableCamera />;
}

export default function HomePreview({
  game,
  interactive,
}: {
  game: RoomGame;
  interactive: boolean;
}) {
  const [drawn, setDrawn] = useState<RoomGame>();
  const [shown, showTable] = useState(game);
  const [parked, parkAt] = useState<RoomGame | undefined>(game);
  const cameraSettled = game === parked && game === shown;
  const canPlay = interactive && cameraSettled && shown === "blackjack";
  const onDraw = drawn === shown ? undefined : () => setDrawn(shown);

  return (
    <>
      <Canvas
        aria-hidden="true"
        camera={{ fov: 50, far: 70 }}
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 1.5]}
        data-table={drawn === shown ? shown : undefined}
        data-camera={cameraSettled ? "settled" : "flying"}
        data-interactive={canPlay || undefined}
      >
        <HomeTableCamera game={game} showTable={showTable} parkAt={parkAt} />
        {shown === "blackjack" && (
          <>
            <BlackjackSurface />
            <BlackjackPreviewPieces interactive={canPlay} onDraw={onDraw} />
          </>
        )}
        {shown === "pool" && <PoolBackdrop onDraw={onDraw} />}
        {shown === "air_hockey" && <AirHockeyBackdrop onDraw={onDraw} />}
      </Canvas>
      {!drawn && <p className="preview-status">Loading 3D preview…</p>}
      {drawn === shown && canPlay && (
        <p className="preview-controls">
          Drag felt to orbit · Click cards to flip · Drag cards or chips
        </p>
      )}
    </>
  );
}
