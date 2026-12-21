import { RoundedBox } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import type { BlackjackCard, BlackjackView } from "@tabletop-arcade/shared";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  CanvasTexture,
  type Group,
  PerspectiveCamera,
  SRGBColorSpace,
} from "three";
import { cardSymbols } from "./cardSymbols";
import { HomeTableControls } from "./HomeTableControls";
import {
  cardLength,
  cardWidth,
  chipRadius,
  feltRadius,
  tableScale,
} from "./homeTableMotion";

function createCardFace(rank: string, suit: string, color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 384;

  const ink = canvas.getContext("2d");
  if (!ink) {
    throw new Error("A 2D canvas is required to draw the preview cards.");
  }

  ink.fillStyle = rank ? "#fff5dc" : "#643b30";
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.strokeStyle = "#dfcfab";
  ink.lineWidth = 2;
  ink.strokeRect(10, 10, 236, 364);
  ink.fillStyle = color;
  ink.textBaseline = "middle";
  ink.textAlign = "center";
  ink.font = "140px Georgia, serif";
  ink.fillText(suit, 128, 201);

  const drawCorner = () => {
    ink.font = "bold 48px Georgia, serif";
    ink.fillText(rank, 39, 47);
    ink.font = "38px Georgia, serif";
    ink.fillText(suit, 39, 88);
  };

  if (rank) {
    drawCorner();
    ink.translate(canvas.width, canvas.height);
    ink.rotate(Math.PI);
    drawCorner();
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function Card({
  rank,
  suit,
  color,
  position,
  angle = 0,
  scale = 1,
  flippable = false,
  onDraw,
}: {
  rank: string;
  suit: string;
  color: string;
  position: [number, number, number];
  angle?: number;
  scale?: number;
  flippable?: boolean;
  onDraw?: () => void;
}) {
  const [textures, setTextures] = useState<{
    face: CanvasTexture;
    back?: CanvasTexture;
  } | null>(null);

  useEffect(() => {
    const face = createCardFace(rank, suit, color);
    const back = flippable ? createCardFace("", "◆", "#dfcfab") : undefined;
    setTextures({ face, back });
    return () => {
      face.dispose();
      back?.dispose();
    };
  }, [rank, suit, color, flippable]);

  return (
    <group
      position={position}
      rotation={[0, angle, 0]}
      scale={scale}
      userData={{ flippable }}
    >
      <RoundedBox
        args={[cardWidth, 0.045, cardLength]}
        radius={0.021}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#fff5dc" roughness={0.8} />
      </RoundedBox>
      {textures?.face && (
        <mesh
          position={[0, 0.024, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onAfterRender={onDraw}
          receiveShadow
        >
          <planeGeometry args={[1.09, 1.65]} />
          <meshStandardMaterial map={textures.face} roughness={0.8} />
        </mesh>
      )}
      {textures?.back && (
        <mesh
          position={[0, -0.024, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[1.09, 1.65]} />
          <meshStandardMaterial map={textures.back} roughness={0.8} />
        </mesh>
      )}
    </group>
  );
}

function ChipStack({
  position,
  count,
  color,
  accent,
}: {
  position: [number, number, number];
  count: number;
  color: string;
  accent: string;
}) {
  return (
    <group position={position}>
      {Array.from({ length: count }, (_, index) => 0.042 + index * 0.082).map(
        (height, index) => (
          <group
            key={height}
            position={[0, height, 0]}
            rotation={[0, index * 0.31, 0]}
          >
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[chipRadius, chipRadius, 0.075, 40]} />
              <meshStandardMaterial color={color} roughness={0.62} />
            </mesh>
            <mesh position={[0, 0.038, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.19, 0.205, 40]} />
              <meshStandardMaterial color={accent} />
            </mesh>
            {Array.from(
              { length: 6 },
              (_, stripe) => (stripe * Math.PI) / 3,
            ).map((angle) => (
              <mesh key={angle} rotation={[0, angle, 0]}>
                <cylinderGeometry
                  args={[0.291, 0.291, 0.077, 4, 1, true, 0, 0.22]}
                />
                <meshStandardMaterial color={accent} />
              </mesh>
            ))}
          </group>
        ),
      )}
    </group>
  );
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

function CardRow({
  cards,
  depth,
}: {
  cards: (BlackjackCard | null)[];
  depth: number;
}) {
  const step = Math.min(1, 4.6 / Math.max(1, cards.length - 1));
  return cards.map((card, index) => (
    <Card
      // biome-ignore lint/suspicious/noArrayIndexKey: Cards occupy stable positions within a row.
      key={index}
      rank={card?.rank ?? ""}
      suit={card ? cardSymbols[card.suit] : "◆"}
      color={
        !card
          ? "#dfcfab"
          : card.suit === "hearts" || card.suit === "diamonds"
            ? "#af3b39"
            : "#20231e"
      }
      position={[
        (index - (cards.length - 1) / 2) * step,
        0.04 + index * 0.019,
        depth,
      ]}
      scale={0.8}
    />
  ));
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

function RoomCamera() {
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;

    // Keep the cards in frame on portrait screens and lift the table above
    // the bottom overlay while keeping the scene itself edge to edge.
    const aspect = width / height;
    camera.fov = Math.min(72, 40 / Math.min(1, aspect));
    camera.setViewOffset(width, height, 0, height * 0.11, width, height);
  }, [camera, width, height]);

  return null;
}

export default function TablePreview({
  game,
  inRoom = false,
  interactive = false,
  playerId,
}: {
  game?: BlackjackView | null;
  inRoom?: boolean;
  interactive?: boolean;
  playerId?: string;
}) {
  const [ready, setReady] = useState(false);
  const onDraw = ready ? undefined : () => setReady(true);
  const turn = game?.turn;
  const ownHandIndex = turn && turn.playerId === playerId ? turn.handIndex : 0;
  const ownCards =
    game?.players.find(({ id }) => id === playerId)?.hands[ownHandIndex]
      ?.cards ?? [];

  return (
    <>
      <Canvas
        aria-hidden="true"
        camera={{ position: [0, 5.5, 5.8], fov: interactive ? 50 : 40 }}
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 1.5]}
      >
        {inRoom && <RoomCamera />}
        <TableSurface onDraw={game ? onDraw : undefined} />
        {game ? (
          <>
            <CardRow cards={game.dealer} depth={-1.15} />
            <CardRow cards={ownCards} depth={1.15} />
          </>
        ) : (
          <PreviewPieces interactive={interactive} onDraw={onDraw} />
        )}
      </Canvas>
      {!ready && <p className="preview-status">Loading 3D preview…</p>}
      {ready && interactive && (
        <p className="preview-controls">
          Drag felt to orbit · Click cards to flip · Drag cards or chips
        </p>
      )}
    </>
  );
}
