import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { RoomGame } from "@tabletop-arcade/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { BlackjackPreviewPieces } from "./BlackjackPreviewPieces";
import { BlackjackSurface } from "./BlackjackSurface";
import { HomeAirHockey } from "./HomeAirHockey";
import { HomePool } from "./HomePool";
import {
  type HomeTablePose,
  homeTableFlightMs,
  homeTablePose,
  sampleHomeTableFlight,
} from "./homeTableFlight";
import { MenuTableCamera } from "./MenuTableCamera";

const playgroundControls = {
  blackjack: {
    hint: "Click deck to deal · Click cards to flip · Drag cards or chips · Drag felt to orbit",
    action: "Deal card",
    reset: "Reset table",
  },
  pool: {
    hint: "Pull back and release to shoot · Drag balls to toss",
    action: "Shoot cue",
    reset: "Rack balls",
  },
  air_hockey: {
    hint: "Drag a mallet to hit the puck",
    action: undefined,
    reset: "Reset rink",
  },
} satisfies Record<RoomGame, { hint: string; action?: string; reset: string }>;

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
  const [reset, setReset] = useState(0);
  const action = useRef<(() => void) | null>(null);
  const canPlay = interactive && cameraSettled;
  const controls = playgroundControls[shown];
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
            <BlackjackPreviewPieces
              key={reset}
              interactive={canPlay}
              action={action}
              onDraw={onDraw}
            />
          </>
        )}
        {shown === "pool" && (
          <HomePool
            key={reset}
            interactive={canPlay}
            action={action}
            onDraw={onDraw}
          />
        )}
        {shown === "air_hockey" && (
          <HomeAirHockey key={reset} interactive={canPlay} onDraw={onDraw} />
        )}
      </Canvas>
      {!drawn && <p className="preview-status">Loading 3D preview…</p>}
      {drawn === shown && canPlay && (
        <fieldset className="preview-controls" aria-label="Table playground">
          <p>{controls.hint}</p>
          <div>
            {controls.action && (
              <button
                type="button"
                className="room-button compact"
                onClick={() => action.current?.()}
              >
                {controls.action}
              </button>
            )}
            <button
              type="button"
              className="room-button compact"
              onClick={() => setReset((value) => value + 1)}
            >
              {controls.reset}
            </button>
          </div>
        </fieldset>
      )}
    </>
  );
}
