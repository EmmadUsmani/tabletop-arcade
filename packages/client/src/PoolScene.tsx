import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type PoolBall,
  type PoolPlayback,
  type PoolVector,
  poolTable,
  samplePoolPlayback,
} from "@tabletop-arcade/shared";
import {
  type Ref,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CanvasTexture,
  type Group,
  PerspectiveCamera,
  SRGBColorSpace,
} from "three";
import { poolBallColor } from "./poolBallColors";

const { length, width, ballRadius, cushions, pockets } = poolTable;
const railWidth = 0.1;
const tableCenter = { x: length / 2, y: width / 2 };

export type PoolHudInsets = { top: number; bottom: number };

function distanceToEdge(
  from: PoolVector,
  direction: PoolVector,
  inset: number,
) {
  const edgeX = direction.x > 0 ? length - inset : inset;
  const edgeY = direction.y > 0 ? width - inset : inset;
  return Math.min(
    direction.x === 0 ? Infinity : (edgeX - from.x) / direction.x,
    direction.y === 0 ? Infinity : (edgeY - from.y) / direction.y,
  );
}

function PoolCamera({
  cue,
  direction,
  hudInsets,
}: {
  cue?: PoolVector;
  direction: PoolVector;
  hudInsets?: PoolHudInsets;
}) {
  const { camera, size, invalidate } = useThree();

  useLayoutEffect(() => {
    if (
      !(camera instanceof PerspectiveCamera) ||
      size.width === 0 ||
      size.height === 0
    )
      return;
    const portrait = size.width < size.height;
    camera.clearViewOffset();
    if (cue) {
      camera.fov = portrait ? 54 : 42;
      const behindCue = distanceToEdge(
        cue,
        { x: -direction.x, y: -direction.y },
        0,
      );
      camera.position.set(
        cue.x - direction.x * 0.42,
        0.137 + Math.max(0, 0.24 - behindCue) * 0.9,
        -cue.y + direction.y * 0.42,
      );
      camera.up.set(0, 1, 0);
      camera.lookAt(
        cue.x + direction.x * 0.84,
        ballRadius,
        -cue.y - direction.y * 0.84,
      );
      const offset = portrait
        ? size.height < 760
          ? 0.15
          : 0.12
        : size.height < 480
          ? 0.1
          : 0.035;
      camera.setViewOffset(
        size.width,
        size.height,
        0,
        size.height * offset,
        size.width,
        size.height,
      );
    } else {
      camera.fov = 42;
      const aspect = size.width / size.height;
      const onScreenWidth = portrait ? width : length;
      const onScreenHeight = portrait ? length : width;
      // Short landscape layouts leave space beside the table for controls.
      const insets = portrait || size.height > 480 ? hudInsets : undefined;
      const defaultHeight = portrait
        ? Math.min(0.62, Math.max(0.42, 1 - 300 / size.height))
        : Math.min(0.73, Math.max(0.38, 1 - 215 / size.height));
      const tableHeight = insets
        ? Math.min(
            portrait ? 0.62 : 0.73,
            Math.max(0.2, 1 - (insets.top + insets.bottom + 24) / size.height),
          )
        : defaultHeight;
      const height =
        Math.max(
          (onScreenWidth + 2 * railWidth) / (aspect * 0.86),
          (onScreenHeight + 2 * railWidth) / tableHeight,
        ) /
        (2 * Math.tan((Math.PI * camera.fov) / 360));
      camera.position.set(tableCenter.x, height, -tableCenter.y);
      camera.up.set(portrait ? 1 : 0, 0, portrait ? 0 : -1);
      camera.lookAt(tableCenter.x, 0, -tableCenter.y);
      const offset = insets
        ? (insets.bottom - insets.top) / 2
        : size.height * (portrait ? (size.height < 760 ? 0.095 : 0.065) : 0.01);
      camera.setViewOffset(
        size.width,
        size.height,
        0,
        offset,
        size.width,
        size.height,
      );
    }
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, cue, direction, hudInsets, invalidate, size.width, size.height]);

  return null;
}

function Felt({ onDraw }: { onDraw?: () => void }) {
  return (
    <>
      <mesh position={[tableCenter.x, -0.76, -tableCenter.y]}>
        <boxGeometry args={[24, 0.06, 24]} />
        <meshStandardMaterial color="#312b23" roughness={0.94} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[tableCenter.x + side * 0.87, -0.41, -tableCenter.y]}
        >
          <boxGeometry args={[0.25, 0.67, 0.82]} />
          <meshStandardMaterial color="#34251f" roughness={0.64} />
        </mesh>
      ))}
      <mesh position={[tableCenter.x, -0.077, -tableCenter.y]}>
        <boxGeometry args={[length + 0.15, 0.114, width + 0.15]} />
        <meshStandardMaterial color="#492b20" roughness={0.62} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[tableCenter.x, 0, -tableCenter.y]}
        onAfterRender={onDraw}
      >
        <planeGeometry args={[length + 0.085, width + 0.085]} />
        <meshStandardMaterial color="#165e47" roughness={0.98} />
      </mesh>
      <mesh position={[length / 4, 0.0005, -tableCenter.y]}>
        <boxGeometry args={[0.0015, 0.001, width]} />
        <meshBasicMaterial color="#a5c3a7" transparent opacity={0.28} />
      </mesh>
      {[length / 4, (3 * length) / 4].map((x) => (
        <mesh
          key={x}
          position={[x, 0.0012, -tableCenter.y]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <circleGeometry args={[0.0065, 12]} />
          <meshBasicMaterial color="#b8c7a5" />
        </mesh>
      ))}
      {cushions.map(({ start, end, inward }) => {
        const alongX = start.y === end.y;
        const span = alongX ? end.x - start.x : end.y - start.y;
        return (
          <group
            key={`${start.x},${start.y}`}
            position={[(start.x + end.x) / 2, 0, -(start.y + end.y) / 2]}
            rotation={[0, alongX ? 0 : Math.PI / 2, 0]}
          >
            <group scale={[1, 1, alongX ? inward.y : -inward.x]}>
              <mesh position={[0, -0.007, 0.063]}>
                <boxGeometry args={[span + 0.034, 0.126, 0.097]} />
                <meshStandardMaterial color="#643c29" roughness={0.61} />
              </mesh>
              <mesh position={[0, 0.029, 0.014]}>
                <boxGeometry args={[span + 0.014, 0.058, 0.028]} />
                <meshStandardMaterial color="#184737" roughness={0.86} />
              </mesh>
              <mesh position={[0, 0.056, 0.108]}>
                <boxGeometry args={[span + 0.03, 0.004, 0.007]} />
                <meshStandardMaterial
                  color="#be8a54"
                  metalness={0.38}
                  roughness={0.4}
                />
              </mesh>
              {[-0.25, 0, 0.25].map((mark) => (
                <mesh
                  key={mark}
                  position={[span * mark, 0.057, 0.064]}
                  rotation={[-Math.PI / 2, 0, Math.PI / 4]}
                >
                  <planeGeometry args={[0.012, 0.012]} />
                  <meshBasicMaterial color="#ead8ac" />
                </mesh>
              ))}
            </group>
          </group>
        );
      })}
      {pockets.map(({ id, center, captureRadius }) => (
        <group key={id} position={[center.x, 0, -center.y]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0017, 0]}>
            <circleGeometry args={[captureRadius + 0.003, 28]} />
            <meshBasicMaterial color="#0f1412" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0019, 0]}>
            <ringGeometry
              args={[captureRadius - 0.003, captureRadius + 0.004, 28]}
            />
            <meshStandardMaterial color="#493c30" roughness={0.55} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function ballTexture(number: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  const stripe = number > 8;
  const color = poolBallColor(number);
  context.fillStyle = stripe ? "#f8f4de" : color;
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (stripe) {
    context.fillStyle = color;
    context.fillRect(0, 33, canvas.width, 62);
  }
  if (number) {
    for (const x of [0, 64, 128, 192, 256]) {
      context.fillStyle = "#fff6df";
      context.beginPath();
      context.arc(x, 64, 20, 0, 2 * Math.PI);
      context.fill();
      context.fillStyle = "#21211e";
      context.font = "bold 24px Arial";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(number), x, 65);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function Ball({
  number,
  position,
  groupRef,
}: Pick<PoolBall, "number" | "position"> & { groupRef: Ref<Group> }) {
  const texture = useMemo(() => ballTexture(number), [number]);
  useEffect(() => () => texture?.dispose(), [texture]);

  return (
    <group ref={groupRef} position={[position.x, 0, -position.y]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.006, 0.0014, 0.008]}
        scale={[1.15, 0.93, 1]}
      >
        <circleGeometry args={[ballRadius, 18]} />
        <meshBasicMaterial
          color="#0a2119"
          transparent
          opacity={0.38}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, ballRadius, 0]} rotation={[0.64, 0.28, 0.47]}>
        <sphereGeometry args={[ballRadius, 24, 16]} />
        <meshStandardMaterial
          map={texture}
          color={texture ? "#fff" : poolBallColor(number)}
          roughness={0.26}
        />
      </mesh>
    </group>
  );
}

function PoolBalls({
  balls,
  playback,
  playbackClock,
  placing,
}: {
  balls: readonly PoolBall[];
  playback?: PoolPlayback;
  playbackClock: RefObject<{ startedAt: number }>;
  placing: boolean;
}) {
  const groups = useRef<(Group | null)[]>([]);
  const reducedMotion = useRef(false);
  const invalidate = useThree(({ invalidate }) => invalidate);

  useLayoutEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    function update() {
      reducedMotion.current = preference.matches;
      invalidate();
    }
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, [invalidate]);

  useFrame(() => {
    const elapsed = performance.now() - playbackClock.current.startedAt;
    const positionAt =
      playback &&
      samplePoolPlayback(
        playback,
        reducedMotion.current ? playback.durationMs : elapsed,
      );
    for (const ball of balls) {
      const group = groups.current[ball.number];
      if (!group) continue;
      const position = positionAt ? positionAt(ball.number) : ball.position;
      group.visible = position !== null;
      if (position) group.position.set(position.x, 0, -position.y);
    }
    if (playback && !reducedMotion.current && elapsed < playback.durationMs) {
      invalidate();
    }
  });

  return balls
    .filter(({ number }) => !placing || number !== 0)
    .map((ball) => (
      <Ball
        key={ball.number}
        {...ball}
        groupRef={(group) => {
          groups.current[ball.number] = group;
        }}
      />
    ));
}

function guideDistance(
  cue: PoolVector,
  direction: PoolVector,
  balls: readonly PoolBall[],
) {
  let distance = distanceToEdge(cue, direction, ballRadius);
  for (const { number, position } of balls) {
    if (number === 0) continue;
    const dx = position.x - cue.x;
    const dy = position.y - cue.y;
    const along = dx * direction.x + dy * direction.y;
    const across = dx * direction.y - dy * direction.x;
    const clearance = (2 * ballRadius) ** 2 - across ** 2;
    if (along > 0 && clearance >= 0)
      distance = Math.min(distance, along - Math.sqrt(clearance));
  }
  return Math.max(0, distance);
}

function Cue({
  position,
  direction,
  balls,
  power,
  tipOffset,
}: {
  position: PoolVector;
  direction: PoolVector;
  balls: readonly PoolBall[];
  power: number;
  tipOffset: PoolVector;
}) {
  const distance = guideDistance(position, direction, balls);
  const pullback = 0.055 + power * 0.075;
  return (
    <group
      position={[position.x, 0, -position.y]}
      rotation={[0, Math.atan2(direction.y, direction.x), 0]}
    >
      <group
        position={[
          -pullback,
          ballRadius * (1 + tipOffset.y * 0.68),
          tipOffset.x * ballRadius * 0.68,
        ]}
      >
        <mesh position={[-0.29, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0055, 0.0105, 0.56, 16]} />
          <meshStandardMaterial color="#cda36d" roughness={0.4} />
        </mesh>
        <mesh position={[-0.003, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0057, 0.0057, 0.016, 16]} />
          <meshStandardMaterial color="#e4d3af" roughness={0.44} />
        </mesh>
        <mesh position={[0.007, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0057, 0.0057, 0.004, 16]} />
          <meshStandardMaterial color="#7593a1" roughness={0.82} />
        </mesh>
        <mesh position={[-0.705, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0105, 0.015, 0.27, 16]} />
          <meshStandardMaterial color="#50312a" roughness={0.57} />
        </mesh>
      </group>
      {distance > ballRadius && (
        <>
          <mesh position={[(distance + ballRadius) / 2, 0.0023, 0]}>
            <boxGeometry args={[distance - ballRadius, 0.001, 0.0024]} />
            <meshBasicMaterial
              color="#d3e6b9"
              transparent
              opacity={0.66}
              depthWrite={false}
            />
          </mesh>
          <mesh
            position={[distance, 0.0024, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[ballRadius - 0.0015, ballRadius, 24]} />
            <meshBasicMaterial
              color="#d3e6b9"
              transparent
              opacity={0.66}
              depthWrite={false}
            />
          </mesh>
        </>
      )}
    </group>
  );
}

export default function PoolScene({
  balls = [],
  playback,
  playbackClock,
  cue,
  direction,
  hudInsets,
  power,
  tipOffset,
  placement,
  onPlace,
}: {
  balls?: readonly PoolBall[];
  playback?: PoolPlayback;
  playbackClock: RefObject<{ startedAt: number }>;
  cue?: PoolVector;
  direction: PoolVector;
  hudInsets?: PoolHudInsets;
  power: number;
  tipOffset: PoolVector;
  placement?: { position: PoolVector; legal: boolean };
  onPlace?: (position: PoolVector) => void;
}) {
  const [ready, setReady] = useState(false);
  return (
    <>
      <Canvas
        aria-hidden="true"
        camera={{ near: 0.025, far: 30 }}
        frameloop="demand"
        dpr={[1, 1.5]}
      >
        <fog attach="fog" args={["#272921", 3.8, 12]} />
        <hemisphereLight args={["#fff4d9", "#61594a", 1.58]} />
        <directionalLight
          color="#fff0d4"
          intensity={2.15}
          position={[0.8, 3.5, 1.35]}
        />
        <PoolCamera cue={cue} direction={direction} hudInsets={hudInsets} />
        <Felt onDraw={ready ? undefined : () => setReady(true)} />
        <PoolBalls
          balls={balls}
          playback={playback}
          playbackClock={playbackClock}
          placing={!!placement}
        />
        {cue && (
          <Cue
            position={cue}
            direction={direction}
            balls={balls}
            power={power}
            tipOffset={tipOffset}
          />
        )}
        {placement && (
          <mesh
            position={[placement.position.x, ballRadius, -placement.position.y]}
          >
            <sphereGeometry args={[ballRadius, 24, 16]} />
            <meshStandardMaterial
              color={placement.legal ? "#fff5da" : "#e57359"}
              transparent
              opacity={0.85}
            />
          </mesh>
        )}
        {onPlace && (
          <mesh
            position={[tableCenter.x, 0.003, -tableCenter.y]}
            rotation={[-Math.PI / 2, 0, 0]}
            onPointerDown={({ button, point }) => {
              if (button === 0) onPlace({ x: point.x, y: -point.z });
            }}
          >
            <planeGeometry args={[length, width]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        )}
      </Canvas>
      {!ready && <p className="preview-status">Loading 3D preview…</p>}
    </>
  );
}
