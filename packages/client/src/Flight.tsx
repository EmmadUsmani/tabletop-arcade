import { useFrame } from "@react-three/fiber";
import type { RoomGame } from "@tabletop-arcade/shared";
import { useLayoutEffect, useRef } from "react";
import { Color, type Group, type InstancedMesh, Object3D } from "three";

type V = [number, number, number];
const tau = 2 * Math.PI;
const ink = "#26203e",
  cream = "#fff3cb",
  orange = "#ff7126",
  red = "#f22d46";
export const plumage = {
  blackjack: "#ffb714",
  pool: "#ff717f",
  air_hockey: "#5494fc",
};
const sides = [-1, 1];
function Orb({ p, s, c, r = [0, 0, 0] }: { p: V; s: V; c: string; r?: V }) {
  return (
    <mesh position={p} scale={s} rotation={r} castShadow receiveShadow>
      <sphereGeometry args={[1, 32, 20]} />
      <meshStandardMaterial color={c} roughness={0.52} />
    </mesh>
  );
}
function Band({ y, r, c, w }: { y: number; r: number; c: string; w: number }) {
  return (
    <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[r, w, 12, 48]} />
      <meshStandardMaterial color={c} />
    </mesh>
  );
}

export function Pilot({
  game,
  small = false,
  cheer = false,
}: {
  game: RoomGame;
  small?: boolean;
  cheer?: boolean;
}) {
  const color = plumage[game],
    penguin = game === "air_hockey";
  const eyes = useRef<Group>(null),
    prop = useRef<Group>(null),
    head = useRef<Group>(null);
  useFrame(({ clock, pointer }, delta) => {
    const t = clock.elapsedTime;
    if (eyes.current)
      eyes.current.scale.y =
        0.08 + 0.92 * Math.min(1, Math.abs(Math.sin(t * 1.13)) * 12);
    if (prop.current)
      prop.current.rotation.y += Math.min(delta, 0.05) * (cheer ? 21 : 7);
    if (head.current) {
      head.current.rotation.y = pointer.x * 0.12 + Math.sin(t * 1.8) * 0.08;
      head.current.rotation.z =
        Math.sin(t * (cheer ? 12 : 2)) * (cheer ? 0.24 : 0.05);
      head.current.position.y =
        Math.abs(Math.sin(t * 6)) * (cheer ? 0.34 : 0.025);
    }
  });
  return (
    <group ref={head}>
      <Orb p={[0, 0, 0]} s={[1, 0.95, 0.94]} c={color} />
      {penguin &&
        sides.map((i) => (
          <Orb
            key={i}
            p={[0.28 * i, -0.1, 0.48]}
            s={[0.54, 0.66, 0.49]}
            c={cream}
          />
        ))}
      <group position={[0, 0.02, 0]} ref={eyes}>
        {sides.map((i) => (
          <group key={i} position={[0.446 * i, 0, penguin ? 0.95 : 0.835]}>
            <Orb p={[0, 0, 0]} s={[0.078, 0.118, 0.059]} c={ink} />
            <Orb
              p={[-0.02, 0.045, 0.052]}
              s={[0.024, 0.026, 0.016]}
              c="white"
            />
          </group>
        ))}
      </group>
      {sides.map((i) => (
        <Orb
          key={i}
          p={[0.62 * i, -0.16, penguin ? 0.858 : 0.719]}
          r={[0, i * 0.69, 0]}
          s={[0.145, 0.072, 0.035]}
          c={game === "pool" ? "#e73750" : "#ff7967"}
        />
      ))}
      <Orb p={[0, -0.235, 0.937]} s={[0.32, 0.108, 0.31]} c="#d73822" />
      <Orb p={[0, -0.15, 0.98]} s={[0.393, 0.127, 0.35]} c={orange} />
      {sides.map((i) => (
        <Orb
          key={i}
          p={[i * 0.105, -0.042, 1.128]}
          s={[0.022, 0.012, 0.04]}
          c="#a94529"
        />
      ))}
      {small ? (
        <group>
          {sides.map((i) => (
            <Orb
              key={i}
              p={[i * 0.1, 0.94, 0]}
              r={[0.48, 0, -i * 0.45]}
              s={[0.1, 0.25, 0.1]}
              c={color}
            />
          ))}
        </group>
      ) : (
        <>
          <group position={[0, 0.46, 0]} rotation={[-0.22, 0, 0]}>
            <Orb p={[0, 0.05, 0]} s={[0.948, 0.56, 0.935]} c={ink} />
            <Band y={-0.047} r={0.909} c="#7d3440" w={0.064} />
            <Orb p={[0, 0.025, 0.936]} s={[0.29, 0.06, 0.06]} c="#ffc452" />
            {sides.map((i) => (
              <group
                key={i}
                position={[0.403 * i, 0.025, 0.85]}
                rotation={[0, i * 0.42, 0]}
              >
                <Orb p={[0, 0, 0]} s={[0.397, 0.397, 0.142]} c="#602b39" />
                <mesh position={[0, 0, 0.104]}>
                  <torusGeometry args={[0.308, 0.057, 16, 48]} />
                  <meshStandardMaterial color="#ffb226" roughness={0.34} />
                </mesh>
                <Orb p={[0, 0, 0.108]} s={[0.276, 0.276, 0.115]} c="#183965" />
                <Orb
                  p={[-0.085, 0.09, 0.215]}
                  s={[0.105, 0.047, 0.012]}
                  r={[0, 0, 0.7]}
                  c="#97eeff"
                />
                <Orb
                  p={[0.04, 0.154, 0.202]}
                  s={[0.035, 0.035, 0.02]}
                  c="white"
                />
              </group>
            ))}
            <Orb p={[0, 0.65, 0]} s={[0.052, 0.18, 0.052]} c={ink} />
            <group ref={prop} position={[0, 0.79, 0]}>
              {sides.map((i) => (
                <Orb
                  key={i}
                  p={[i * 0.414, 0, 0]}
                  s={[0.44, 0.046, 0.134]}
                  r={[0.34, 0, 0]}
                  c={red}
                />
              ))}
            </group>
            <Orb p={[0, 0.81, 0]} s={[0.123, 0.12, 0.123]} c="#ffce24" />
          </group>
          <Band y={-0.62} r={0.766} c={red} w={0.133} />
          <Band y={-0.74} r={0.689} c="#b61e41" w={0.105} />
        </>
      )}
    </group>
  );
}
function Wing({ side, color }: { side: number; color: string }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current)
      ref.current.rotation.z =
        side * (0.17 + 0.3 * Math.sin(clock.elapsedTime * 2.7));
  });
  return (
    <group ref={ref} position={[side * 1.07, -0.76, 0]} scale={[side, 1, 1]}>
      <Orb p={[0.72, 0, 0]} s={[1.1, 0.33, 0.77]} c={color} />
      {[0, 1, 2, 3].map((j) => (
        <Orb
          key={j}
          p={[1.31 - j * 0.16, 0, 0.46 - j * 0.38]}
          r={[0, 0.22 + j * 0.14, 0]}
          s={[1.03 - j * 0.07, 0.207, 0.297]}
          c={color}
        />
      ))}
    </group>
  );
}
export function Carrier({
  game,
  children,
}: {
  game: RoomGame;
  children?: React.ReactNode;
}) {
  const color = plumage[game];
  return (
    <group>
      <Orb p={[0, -1.04, 0]} s={[1.76, 1.05, 2.51]} c={color} />
      <Orb p={[0, -1.47, 0.1]} s={[1.48, 0.73, 2.23]} c={cream} />
      {sides.map((i) => (
        <group key={i}>
          <Wing side={i} color={color} />
          <Orb
            p={[i * 0.55, -1.52, -1.85]}
            s={[0.306, 0.137, 0.52]}
            r={[0.32, -0.21 * i, 0]}
            c={orange}
          />
          {[0, 1].map((j) => (
            <Orb
              key={j}
              p={[i * (0.24 + j * 0.34), -0.68, -2.24]}
              s={[0.32, 0.24, 0.91]}
              r={[0.58, -i * (0.17 + 0.34 * j), 0]}
              c={color}
            />
          ))}
        </group>
      ))}
      {children && (
        <group position={[0, -0.33, 2.04]} rotation={[0, 0.42, 0]} scale={1.18}>
          <Pilot game={game} />
        </group>
      )}
      {children}
    </group>
  );
}

function Clouds({ home }: { home: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const o = new Object3D();
    let seed = 287;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (let i = 0; i < 96; i++) {
      const a = rand() * tau,
        d = 5 + rand() * 20,
        x = Math.sin(a) * d,
        z = Math.cos(a) * d;
      const y = home
        ? z > 0
          ? -6 - rand() * 3
          : rand() * 8 - 7
        : -4.1 - rand() * 6;
      const size = (0.43 + rand() * 1.25) * (home ? 1 : 0.72);
      for (let j = 0; j < 6; j++) {
        const r = (0.51 + rand() * 0.63) * size;
        o.position.set(
          x + (j - 2.5) * 0.73 * size,
          y + r * 0.44,
          z + rand() * 0.82,
        );
        o.scale.set(r * 1.25, r, r);
        o.updateMatrix();
        ref.current.setMatrixAt(i * 6 + j, o.matrix);
      }
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, [home]);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.012;
  });
  return (
    <instancedMesh
      args={[undefined, undefined, 576]}
      ref={ref}
      frustumCulled={false}
    >
      <sphereGeometry args={[1, 16, 12]} />
      <meshLambertMaterial
        color="#fff7ea"
        emissive="#b6b1d8"
        emissiveIntensity={0.48}
      />
    </instancedMesh>
  );
}

export function Balloon({ p, scale, c }: { p: V; scale: number; c: string }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y = p[1] + Math.sin(clock.elapsedTime + p[0]) * 0.24;
      ref.current.rotation.z = 0.1 * Math.sin(clock.elapsedTime * 0.6 + p[0]);
    }
  });
  return (
    <group ref={ref} position={p} scale={scale}>
      {Array.from({ length: 12 }, (_, j) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: Permanent balloon panels.
        <group rotation={[0, (j * tau) / 12, 0]} key={j * 2}>
          <Orb
            p={[0, 0, 0.455]}
            s={[0.299, 1.07, 0.51]}
            c={j % 2 ? cream : c}
          />
        </group>
      ))}
      <mesh position={[0, -0.86, 0]}>
        <cylinderGeometry args={[0.7, 0.256, 0.62, 24]} />
        <meshStandardMaterial color={c} />
      </mesh>
      <Band y={-1.16} r={0.26} w={0.043} c={cream} />
      {sides.map((i) => (
        <Orb key={i} p={[0.2 * i, -1.4, 0]} s={[0.019, 0.34, 0.019]} c={ink} />
      ))}
      <mesh position={[0, -1.76, 0]}>
        <cylinderGeometry args={[0.29, 0.21, 0.35, 8]} />
        <meshStandardMaterial color="#c2633b" />
      </mesh>
    </group>
  );
}

export function Sky({
  game,
  home = false,
}: {
  game: RoomGame;
  home?: boolean;
}) {
  const top = { blackjack: "#39b6ff", pool: "#9273f5", air_hockey: "#4876ec" }[
    game
  ];
  const bottom = {
    blackjack: "#fff4db",
    pool: "#ffb695",
    air_hockey: "#9afbea",
  }[game];
  return (
    <>
      <mesh frustumCulled={false} renderOrder={-10}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          depthWrite={false}
          depthTest={false}
          uniforms={{
            a: { value: new Color(top) },
            b: { value: new Color(bottom) },
          }}
          vertexShader="varying float v; void main(){v=uv.y; gl_Position=vec4(position.xy,1.,1.);}"
          fragmentShader={`uniform vec3 a,b; varying float v; void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.16,1.04,v)),1.);
 #include <colorspace_fragment>
 }`}
        />
      </mesh>
      <Clouds home={home} />
      {home && <Glimmers />}
      {home ? (
        <>
          <Balloon p={[5.85, 1.96, -3]} c={red} scale={0.61} />
          <Balloon p={[-5, 0.05, -6]} c="#fb7735" scale={0.45} />
          <Balloon p={[0.25, -2, -5]} c="#8553de" scale={0.32} />
        </>
      ) : (
        <>
          <Balloon p={[-5, -1.6, -4]} c={red} scale={0.74} />
          <Balloon p={[4, -2, -3.3]} c="#ff8529" scale={0.51} />
          <Balloon p={[-3.65, -2.5, 1]} c="#8640de" scale={0.38} />
        </>
      )}
    </>
  );
}

export function Escort({
  game,
  p,
  size,
  yaw = 0,
  tilt = -0.81,
  cheer = false,
}: {
  game: RoomGame;
  p: V;
  size: number;
  yaw?: number;
  tilt?: number;
  cheer?: boolean;
}) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current)
      ref.current.position.y =
        p[1] + Math.sin(clock.elapsedTime * 2.7 + p[0]) * size * 0.105;
  });
  return (
    <group ref={ref} position={p} rotation={[tilt, yaw, 0, "YXZ"]} scale={size}>
      <Pilot game={game} cheer={cheer} />
      {sides.map((i) => (
        <group key={i} scale={0.46} position={[0.26 * i, 0.13, 0]}>
          <Wing side={i} color={plumage[game]} />
        </group>
      ))}
    </group>
  );
}

const stars: V[] = [
  [-0.93, 2.52, 0.107],
  [-0.66, 2.25, 0.053],
  [3.45, 2.52, 0.09],
  [4.42, -1.4, 0.078],
  [4.63, -1.2, 0.04],
  [-0.72, -1.98, 0.073],
  [0.21, -1.86, 0.048],
  [3.81, 2.27, 0.034],
];
function Glimmers() {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    ref.current?.children.forEach((child, i) => {
      child.scale.setScalar(
        (stars[i]?.[2] ?? 0) *
          (0.78 + 0.32 * Math.sin(clock.elapsedTime * 2 + i)),
      );
    });
  });
  return (
    <group ref={ref}>
      {stars.map(([x, y]) => (
        <group key={x} position={[x, y, 0]}>
          <mesh scale={[0.52, 1.36, 0.35]}>
            <octahedronGeometry />
            <meshBasicMaterial color="#ffffed" />
          </mesh>
          <mesh scale={[0.97, 0.36, 0.35]}>
            <octahedronGeometry />
            <meshBasicMaterial color="#ffffed" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
