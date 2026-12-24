import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { RoomGame } from "@tabletop-arcade/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { NeutralToneMapping } from "three";
import { BlackjackPreviewPieces } from "./BlackjackPreviewPieces";
import { BlackjackSurface, blackjackFloor } from "./BlackjackSurface";
import { SeatedPawn } from "./BlackjackTable";
import { seatAngles } from "./blackjackLayout";
import { Letters } from "./design/Letters";
import { Pawn, useLife } from "./design/Pawn";
import { worlds } from "./design/palette";
import { BlackjackSet } from "./design/SetPieces";
import { World } from "./design/World";
import { HomeAirHockey } from "./HomeAirHockey";
import { HomePool } from "./HomePool";
import {
  type HomeTablePose,
  homeTableFlightMs,
  homeTablePose,
  homeTableStations,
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
  aside,
}: {
  game: RoomGame;
  showTable: (game: RoomGame) => void;
  parkAt: (game: RoomGame | undefined) => void;
  aside: boolean;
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

  return <MenuTableCamera aside={aside} />;
}

const titles = {
  blackjack: {
    text: "BLACKJACK",
    size: 3.3,
    side: "#ffd23f",
    shadow: "#a01528",
  },
  pool: { text: "POOL", size: 4.1, side: "#ff5d47", shadow: "#a55300" },
  air_hockey: {
    text: "AIR HOCKEY",
    size: 2.95,
    side: "#ffd23f",
    shadow: "#26108f",
  },
} satisfies Record<
  RoomGame,
  { text: string; size: number; side: string; shadow: string }
>;

function HomeStage({ game }: { game: RoomGame }) {
  useLife(true);
  const [x, , z] = homeTableStations[game];
  return (
    <>
      <World game={game} floor={blackjackFloor} reach={90} />
      <Letters
        key={game}
        {...titles[game]}
        step={worlds[game].set[2]}
        position={[x, blackjackFloor + titles[game].size * 0.4, z - 9]}
      />
    </>
  );
}

// Solo setup seats this many opponents. Fill the far side of the table first.
const guestSeats = [3, 4, 5, 6, 1, 2];

function HomeBlackjackSeats({ guests = 4 }: { guests?: number }) {
  return (
    <>
      <BlackjackSet floor={blackjackFloor} />
      <Pawn
        color="#ffffff"
        hat="dealer"
        hatColor="#1f1140"
        position={[0, blackjackFloor + 0.4, -4.7]}
        scale={2.7}
        phase={5}
        shadow="#a01528"
      />
      {guestSeats.slice(0, guests).map((seat, index) => (
        <SeatedPawn key={seat} seat={index + 1} angle={seatAngles[seat] ?? 0} />
      ))}
    </>
  );
}

export default function HomePreview({
  game,
  interactive,
  aside = false,
  guests,
}: {
  game: RoomGame;
  interactive: boolean;
  /** Slide the table out from under an open menu panel. */
  aside?: boolean;
  /** How many opponents to seat while setting up a solo game. */
  guests?: number;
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
        camera={{ fov: 31, near: 0.5, far: 220 }}
        gl={{ toneMapping: NeutralToneMapping }}
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 1.5]}
        data-table={drawn === shown ? shown : undefined}
        data-camera={cameraSettled ? "settled" : "flying"}
        data-interactive={canPlay || undefined}
      >
        <HomeTableCamera
          game={game}
          showTable={showTable}
          parkAt={parkAt}
          aside={aside}
        />
        <HomeStage game={shown} />
        {shown === "blackjack" && (
          <>
            <BlackjackSurface />
            <HomeBlackjackSeats guests={guests} />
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
            guests={guests}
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
