import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as T from "three";
import { cat, Model, miniature } from "./models";

const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Camera-facing additive falloff around the paper shades.
export function Glow({ size = 1 }: { size?: number }) {
  const map = useMemo(() => {
    const pixels = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < 4096; i++) {
      const d = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
      pixels.set(
        [255, 255, 255, Math.round(255 * Math.max(0, 1 - d) ** 2)],
        4 * i,
      );
    }
    const t = new T.DataTexture(pixels, 64, 64);
    t.magFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <sprite scale={[size, size, 1]}>
      <spriteMaterial
        color="#ff8020"
        opacity={0.48}
        map={map}
        depthWrite={false}
        blending={T.AdditiveBlending}
      />
    </sprite>
  );
}
function lamp(
  m: Model,
  x: number,
  y: number,
  z: number,
  r: number,
  peach: boolean,
) {
  const c = peach ? "+#ff6633" : "+#ffb635";
  m.ell(x, y, z, r, r * 1.24, r, c, 0, 16);
  for (const s of [-1, 1]) {
    m.cyl(x, y + s * r * 1.19, z, r * 0.48, 0.25 * r, "#411935", r * 0.48, 12);
    for (let i = 1; i < 4; i++)
      m.cyl(
        x,
        y + s * r * i * 0.267,
        z,
        r * (Math.sqrt(1 - (i * 0.215) ** 2) + 0.01),
        r * 0.045,
        peach ? "#fd5425" : "#ff9833",
        undefined,
        16,
      );
  }
  m.cyl(x, y - r * 1.63, z, 0.056 * r, 0.702 * r, "#ff6e37");
  m.ell(x, y - r * 1.48, z, 0.157 * r, 0.157 * r, 0.157 * r, "+#ffbb32", 0, 8);
}
function scenery(home: boolean) {
  const m = new Model();
  let seed = 91;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = -14; i <= 14; i++) {
    const x = i * 2.42,
      z = -14 - rand() * 3;
    m.ell(x, 0, -23, 6, 1.2 + rand() * 2.5, 5, "#66509c", 0, 10);
    const tiers = Math.abs(i) === 4 ? 4 : 1 + Math.floor(rand() * 1.3);
    for (let j = 0; j < tiers; j++) {
      const w = 2.24 - j * 0.234,
        y = j * 1.231 + 1.15;
      m.box(x, y - 0.611, z, w * 0.858, 1.37, 1.46, "#522653");
      for (let a = -2; a <= 2; a++)
        m.box(
          x + w * a * 0.149,
          y - 0.46,
          z + 0.745,
          w * 0.086,
          0.506,
          0.049,
          rand() > 0.25 ? "+#ff9744" : "#aa4361",
        );
      m.box(x, y - 0.48, z + 0.78, w * 0.858, 0.055, 0.075, "#61244b");
      m.cyl(x, y + 0.3, z, w * 0.296, 0.69, "#252256", w * 0.86, 4);
      m.box(x, y, z, w * 1.224, 0.11, w * 1.22, "#291745");
      for (const s of [-1, 1])
        m.box(
          x + s * w * 0.54,
          y + 0.048,
          z,
          w * 0.277,
          0.134,
          w * 1.24,
          "#322352",
          0.0,
          s * 0.296,
        );
      if (tiers > 2 && j === tiers - 1) {
        m.cyl(x, y + 1.02, z, 0.019, 1.35, "#331945", 0.123, 8);
        for (let a = 0; a < 3; a++)
          m.ell(
            x,
            y + 0.89 + a * 0.265,
            z,
            0.16,
            0.126,
            0.16,
            "#fa6946",
            0,
            10,
          );
      }
    }
  }
  for (let i = 0; i < 36; i++) {
    const x = rand() * 36 - 18,
      z = -9 - rand() * 3;
    m.ell(x, 0.46, z, 1.35, 0.43 + rand() * 0.47, 1, "#39255d", 0, 10);
    if (i % 2 === 0) lamp(m, x, 0.94, z + 1, 0.16, true);
  }
  // Reflections break into narrow strokes along the far bank.
  for (let i = 0; i < 320; i++) {
    const x = (Math.floor(rand() * 21) - 10) * 1.45 + rand() * 0.59,
      z = -10 + rand() * 10;
    m.ell(
      x,
      0.014,
      z,
      0.046 + rand() * 0.25,
      0.008,
      0.025,
      rand() > 0.7 ? "+#ff9852" : "#c15c98",
      0,
      6,
    );
  }
  for (const s of [-1, 1]) {
    const x = s * (home ? 6.72 : 6.26);
    for (let i = 0; i < 3; i++) {
      const z = -4 + i * 3.2;
      m.cyl(x, 0.56, z, 0.096, 1.55, "#7b293f");
      lamp(m, x, 1.58, z, 0.295, true);
    }
    m.box(x, 0.85, -0.75, 0.117, 0.124, 7.3, "#cc3e44");
    for (let a = 0; a < 3; a++) {
      const z = -6 + a * 0.85;
      m.cyl(s * (7 + a), 1.95, z, 0.13, 4.2, "#431b47", 0.245, 8, s * 0.168);
      for (let i = 0; i < 36; i++) {
        const dx = rand() * 4 - 2;
        m.ell(
          s * (7 + a) + dx,
          3.59 + a * 0.6 + rand() * 0.98 - dx * dx * 0.23,
          z + rand() * 1.85,
          0.28 + rand() * 0.67,
          0.31 + rand() * 0.47,
          0.6,
          ["#c44282", "#fa6f9c", "#9e316e", "#ff91a7"][i % 4] ?? "#ff91a7",
          0,
          8,
        );
      }
    }
    for (let j = 0; j < 17; j++) {
      const x = s * (2.92 + rand() * 4),
        z = 2 + rand() * 4;
      const r = rand() * 0.349 + 0.14;
      m.cyl(x, 0.025, z, r, 0.051, j % 2 ? "#088586" : "#176a75", r, 22);
      for (let a = 0; a < 6; a++)
        m.box(
          x + 0.4 * r * Math.sin(a * 1.047),
          0.052,
          z + 0.4 * r * Math.cos(a * 1.047),
          0.008,
          0.003,
          0.77 * r,
          "#25958c",
          0,
          0,
          0,
          a * 1.047,
        );
      if (j % 3 === 1) {
        for (let a = 0; a < 7; a++)
          m.ell(
            x + 0.113 * Math.sin(a * 0.898),
            0.156,
            z + 0.113 * Math.cos(a * 0.898),
            0.09,
            0.068,
            0.181,
            "#ff79ab",
            0,
            10,
            -0.59,
            a * 0.898,
          );
        m.ell(x, 0.179, z, 0.104, 0.094, 0.104, "+#ffbe38", 0, 10);
      }
    }
  }
  for (let i = 0; i < (home ? 100 : 0); i++) {
    const r = rand() * 0.025 + 0.009;
    m.ell(
      rand() * 19 - 9.5,
      rand() * 7,
      -6 + rand() * 10,
      r,
      r,
      r,
      "+#ffbc45",
      0,
      6,
    );
  }
  if (home)
    for (const s of [-1, 1]) {
      function cord(a: number): [number, number, number] {
        return [
          s * (2.07 + a * 5),
          4.88 + 1.14 * (a - 0.25) ** 2 + 0.61 * (1 - a),
          2.35 + a * 2.1,
        ];
      }
      m.arc(
        [[0, 6.9, 2], cord(0), cord(0.32), cord(0.67), cord(1)],
        0.027,
        "#28132d",
      );
      for (let i = 0; i < 6; i++) {
        const [x, y, z] = cord(i * 0.151 + 0.052),
          r = 0.172 + i * 0.057;
        m.cyl(x, y - 0.12, z, 0.015, 0.28, "#42193d");
        lamp(m, x, y - r * 1.16 - 0.23, z, r, i % 2 === 0);
      }
    }
  return m.bake();
}
const sky = `
varying vec3 p;
void main(){
vec3 v=normalize(p-cameraPosition);
float h=smoothstep(-.1,.24,v.y);
vec3 col=mix(vec3(1.,.19,.22),vec3(.081,.025,.287),smoothstep(-.163,.018,v.y));
col=mix(col,vec3(.011,.01,.099),h);
float moon=length(v.xy-vec2(.199,-.045));
col+=vec3(.8,.34,.085)*exp(-moon*21.)+vec3(1.,.77,.29)*(1.-smoothstep(.044,.045,moon));
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`;
const water = `
varying vec3 p; uniform float time;
void main(){
vec2 q=p.xz;
float z=q.y+.12*sin(q.x*3.+time);
float rip=sin(17.*z+time+sin(q.x*4.1+z*1.7))*sin(q.x*2.+z*3.+time*.41);
float glint=smoothstep(.89,.99,rip);
float x=q.x+.13*rip;
vec3 col=mix(vec3(.014,.017,.102),vec3(.018,.094,.237),.5+.5*cos(z*2.7+sin(x*1.7)+rip*.37));
col+=vec3(.067,.23,.28)*glint;
col+=vec3(.35,.067,.18)*smoothstep(2.,11.,-z)*(.7+.3*rip);
col+=vec3(.83,.12,.032)*pow(max(0.,cos(1.028*x)),20.)*(.65+rip*.35)*smoothstep(-1.,4.,z);
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`;
const vertexShader =
  "varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}";
export function River({ home = false }: { home?: boolean }) {
  const geometry = useMemo(() => scenery(home), [home]);
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);
  const petal = useMemo(() => new T.Object3D(), []);
  const petals = useRef<T.InstancedMesh>(null);
  useFrame(({ clock }) => {
    const t = motion.matches ? 0 : clock.elapsedTime;
    uniforms.time.value = t;
    if (!petals.current || !home) return;
    const o = petal;
    for (let i = 0; i < 70; i++) {
      o.position.set(
        8 * Math.sin(i * 417.26) + 0.44 * Math.sin(t + i),
        6 - ((t * 0.44 + i * 1.347) % 6),
        Math.cos(i * 673) * 4,
      );
      o.rotation.set(i + t, i + t * 0.35, t * 0.7 + i * 19);
      o.updateMatrix();
      petals.current.setMatrixAt(i, o.matrix);
    }
    petals.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {home &&
        [-1, 1].flatMap((s) =>
          [0, 1, 2, 3, 4].map((i) => {
            const a = i * 0.151 + 0.052,
              r = 0.172 + i * 0.057;
            return (
              <group
                key={s * (i + 1)}
                position={[
                  s * (2.07 + a * 5),
                  4.88 +
                    1.14 * (a - 0.25) ** 2 +
                    0.61 * (1 - a) -
                    r * 1.16 -
                    0.23,
                  2.35 + a * 2.1 + 0.12,
                ]}
              >
                <Glow size={r * 6.2} />
              </group>
            );
          }),
        )}
      <mesh geometry={geometry}>
        <meshStandardMaterial vertexColors roughness={0.68} />
      </mesh>
      <mesh>
        <sphereGeometry args={[42, 32, 18]} />
        <shaderMaterial
          side={T.BackSide}
          vertexShader={vertexShader}
          fragmentShader={sky}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[66, 66]} />
        <shaderMaterial
          vertexShader={vertexShader}
          fragmentShader={water}
          uniforms={uniforms}
        />
      </mesh>
      {home && (
        <instancedMesh
          ref={petals}
          args={[undefined, undefined, 70]}
          frustumCulled={false}
        >
          <sphereGeometry args={[0.032, 6, 4]} />
          <meshBasicMaterial color="#ff92af" />
        </instancedMesh>
      )}
    </>
  );
}
export function LuckyCat({ kind = 0 }: { kind?: number }) {
  const geometry = useMemo(() => cat(kind), [kind]);
  const ref = useRef<T.Mesh>(null);
  useFrame(({ clock, pointer }) => {
    if (motion.matches) return;
    const t = clock.elapsedTime * 2 + kind;
    if (!ref.current) return;
    ref.current.rotation.y = 0.12 * pointer.x + 0.06 * Math.sin(t * 0.57);
    ref.current.rotation.z = 0.043 * Math.sin(t * 0.69);
    ref.current.position.y = 0.036 * Math.cos(t);
  });
  return (
    <mesh ref={ref} geometry={geometry}>
      <meshStandardMaterial vertexColors roughness={0.51} />
    </mesh>
  );
}
function Boat({
  kind,
  hot,
  hide,
}: {
  kind: number;
  hot: boolean;
  hide: boolean;
}) {
  const geometry = useMemo(() => miniature(kind), [kind]);
  const ref = useRef<T.Group>(null);
  useFrame(({ clock }, dt) => {
    const b = ref.current;
    if (!b) return;
    if (motion.matches) {
      b.visible = !hide;
      b.rotation.y = (1 - kind) * 0.183;
      b.position.y = 0;
      return;
    }
    b.visible = b.position.y > -3.8 || !hide;
    b.rotation.y =
      (1 - kind) * 0.183 + 0.033 * Math.sin(clock.elapsedTime + kind);
    b.position.y = T.MathUtils.damp(
      b.position.y,
      hide ? -4 : hot ? 0.22 : 0,
      6,
      dt,
    );
    b.rotation.z = 0.012 * Math.sin(clock.elapsedTime * 1.33 + kind * 2);
  });
  return (
    <group ref={ref} position={[(kind - 1) * 4.38, 0, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
        <circleGeometry args={[2.09, 64]} />
        <meshBasicMaterial transparent opacity={0.59} color="#0a0c31" />
      </mesh>
      {[2.14, 2.31].map((radius) => (
        <mesh
          key={radius}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.026, 0]}
        >
          <ringGeometry args={[radius, radius + 0.017, 76, 1, kind, 4.7]} />
          <meshBasicMaterial transparent opacity={0.44} color="#60c3ff" />
        </mesh>
      ))}
      <mesh geometry={geometry}>
        <meshStandardMaterial vertexColors roughness={0.49} />
      </mesh>
      <group position={[0, 1.973, -0.405]} scale={1.19}>
        <LuckyCat kind={kind} />
      </group>
    </group>
  );
}
function Lens({ focus }: { focus: number }) {
  const { camera, size } = useThree();
  useFrame((state, dt) => {
    const a = size.width / size.height;
    const x = focus < 0 ? 0 : 4.38 * (focus - 1) + 1.74;
    const z = focus < 0 ? Math.max(15, 23.9 / a) : Math.max(9.3, 14 / a);
    if (motion.matches) {
      camera.position.set(x, 5.8, z);
      camera.lookAt(x, 1.64, 0);
      return;
    }
    camera.position.x = T.MathUtils.damp(camera.position.x, x, 6, dt);
    camera.position.z = T.MathUtils.damp(camera.position.z, z, 6, dt);
    camera.lookAt(
      camera.position.x + state.pointer.x * 0.086,
      1.64 + state.pointer.y * 0.06,
      0,
    );
  });
  return null;
}
export default function Festival({
  focus,
  hover,
}: {
  focus: number;
  hover: number;
}) {
  return (
    <Canvas
      frameloop={motion.matches ? "demand" : "always"}
      dpr={[1, 1.5]}
      camera={{ position: [0, 5.8, 16], fov: 32, far: 80 }}
    >
      <Lens focus={focus} />
      <hemisphereLight args={["#fff1ff", "#fc98b8", 1.55]} />
      <directionalLight
        position={[-5, 9, 6]}
        intensity={2.25}
        color="#ffe3b1"
      />
      <directionalLight position={[2, 3, -5]} intensity={3} color="#ff80aa" />
      <River home />
      {[0, 1, 2].map((i) => (
        <Boat
          key={i}
          kind={i}
          hot={hover === i && focus < 0}
          hide={focus >= 0 && i !== focus}
        />
      ))}
    </Canvas>
  );
}
