import { useMemo } from "react";
import { Glow, LuckyCat, River } from "./Festival";
import { Model } from "./models";

function gates(w: number, h: number, k: number) {
  const m = new Model();
  for (const s of [-1, 1]) {
    const z = s * (h + 0.105);
    m.box(0, -0.075, z, 2 * w + 0.18, 0.177, 0.108, "#ab3041", 0.022);
    m.box(0, -0.014, z, 2 * w + 0.2, 0.035, 0.117, "#ffb635", 0.014);
    for (let i = -9; i <= 9; i++) {
      const x = (i * w) / 9;
      m.ell(x, 0.004, z, 0.019, 0.017, 0.019, "+#ffb530", 0, 10);
    }
    for (const side of [-1, 1]) {
      const x = side * (w + 0.095);
      m.box(x, -0.076, 0, 0.102, 0.171, 2 * h + 0.17, "#aa293e", 0.022);
      m.box(x, -0.021, 0, 0.115, 0.025, 2 * h + 0.12, "#ffb442", 0.009);
      for (const d of [0.32, 0.8]) {
        const a = x * 1.075,
          b = z * d;
        m.cyl(a, -0.068, b, 0.035, 0.42, "#7e2339");
        m.cyl(a, 0.12, b, 0.061, 0.026, "#391934");
        m.ell(
          a,
          0.199,
          b,
          0.077,
          0.099,
          0.077,
          d > 0.5 ? "+#ff5431" : "+#ffb124",
        );
        m.cyl(a, 0.29, b, 0.048, 0.019, "#381940");
      }
    }
  }
  if (k === 2)
    for (const s of [-1, 1]) {
      const c = s === -1 ? "#ff5346" : "#24c6ff";
      for (let i = -2; i <= 2; i++) {
        m.box(s * 1.134, 0.035, i * 0.099, 0.06, 0.043, 0.084, c, 0.016);
      }
    }
  return m.bake();
}
export function Court({ hockey = false }: { hockey?: boolean }) {
  const g = useMemo(
    () => (hockey ? gates(1.058, 0.63, 2) : gates(1.37, 0.74, 1)),
    [hockey],
  );
  return (
    <>
      <group position={[0, -0.28, 0]} scale={0.335}>
        <River />
      </group>
      {[-1, 1].flatMap((s) =>
        [-0.8, -0.32, 0.32, 0.8].map((d) => (
          <group
            key={`${s}:${d}`}
            position={[
              s * (hockey ? 1.239 : 1.575),
              0.213,
              d * (hockey ? 0.735 : 0.845),
            ]}
          >
            <Glow size={0.59} />
          </group>
        )),
      )}
      <mesh geometry={g}>
        <meshStandardMaterial vertexColors />
      </mesh>
      <group
        position={[0, 0.179, hockey ? -0.835 : -0.941]}
        rotation={[-0.78, 0, 0]}
        scale={0.193}
      >
        <LuckyCat kind={hockey ? 2 : 1} />
      </group>
    </>
  );
}
