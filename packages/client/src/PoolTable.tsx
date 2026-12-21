import { poolTable } from "@tabletop-arcade/shared";
import { BackSide, Vector2 } from "three";
import { poolTableShapes } from "./poolTableGeometry";

const { length, width, cushions, pockets } = poolTable;
const { cabinet, cloth, rail, trim, cushionFaces } = poolTableShapes;
const cabinetDepth = {
  depth: 0.133,
  steps: 1,
  bevelEnabled: false,
  curveSegments: 16,
};
const railDepth = {
  depth: 0.105,
  steps: 1,
  bevelEnabled: false,
  curveSegments: 16,
};
const cushionDepth = {
  depth: 0.042,
  steps: 1,
  bevelEnabled: true,
  bevelSize: 0.004,
  bevelThickness: 0.004,
  bevelSegments: 1,
};

const pocketLiners = pockets.map(({ captureRadius }) => [
  new Vector2(0, -0.106),
  new Vector2(captureRadius * 0.52, -0.106),
  new Vector2(captureRadius * 0.82, -0.064),
  new Vector2(captureRadius, -0.014),
  new Vector2(captureRadius, 0.001),
]);

export default function PoolTable({ onDraw }: { onDraw?: () => void }) {
  return (
    <>
      <mesh position={[length / 2, -0.76, -width / 2]}>
        <boxGeometry args={[24, 0.06, 24]} />
        <meshStandardMaterial color="#312b23" roughness={0.94} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[length / 2 + side * 0.87, -0.41, -width / 2]}
        >
          <boxGeometry args={[0.25, 0.67, 0.82]} />
          <meshStandardMaterial color="#34251f" roughness={0.64} />
        </mesh>
      ))}
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh position={[0, 0, -0.134]}>
          <extrudeGeometry args={[cabinet, cabinetDepth]} />
          <meshStandardMaterial
            attach="material-0"
            color="#433329"
            roughness={0.86}
          />
          <meshStandardMaterial
            attach="material-1"
            color="#492b20"
            roughness={0.62}
          />
        </mesh>
        <mesh onAfterRender={onDraw}>
          <shapeGeometry args={[cloth, 16]} />
          <meshStandardMaterial color="#165e47" roughness={0.98} />
        </mesh>
        <mesh position={[0, 0, -0.053]}>
          <extrudeGeometry args={[rail, railDepth]} />
          <meshStandardMaterial
            attach="material-0"
            color="#704632"
            roughness={0.48}
          />
          <meshStandardMaterial
            attach="material-1"
            color="#694431"
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0, 0, 0.0525]}>
          <shapeGeometry args={[trim, 16]} />
          <meshStandardMaterial
            color="#bc8959"
            metalness={0.27}
            roughness={0.44}
          />
        </mesh>
        <mesh position={[0, 0, 0.004]}>
          <extrudeGeometry args={[cushionFaces, cushionDepth]} />
          <meshStandardMaterial color="#245c47" roughness={0.86} />
        </mesh>
        {cushions.flatMap(({ start, end, inward }) =>
          [0.25, 0.5, 0.75].map((mark) => (
            <mesh
              key={`${start.x},${start.y},${mark}`}
              position={[
                start.x + (end.x - start.x) * mark - inward.x * 0.085,
                start.y + (end.y - start.y) * mark - inward.y * 0.085,
                0.053,
              ]}
              rotation={[0, 0, Math.PI / 4]}
            >
              <planeGeometry args={[0.012, 0.012]} />
              <meshBasicMaterial color="#ead8ac" />
            </mesh>
          )),
        )}
      </group>
      <mesh position={[length / 4, 0.0005, -width / 2]}>
        <boxGeometry args={[0.0015, 0.001, width]} />
        <meshBasicMaterial color="#a5c3a7" transparent opacity={0.28} />
      </mesh>
      {[length / 4, (3 * length) / 4].map((x) => (
        <mesh
          key={x}
          position={[x, 0.0012, -width / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <circleGeometry args={[0.0065, 12]} />
          <meshBasicMaterial color="#b8c7a5" />
        </mesh>
      ))}
      {pockets.map(({ id, center, captureRadius }, index) => (
        <group key={id} position={[center.x, 0, -center.y]}>
          <mesh>
            <latheGeometry args={[pocketLiners[index], 64]} />
            <meshStandardMaterial
              side={BackSide}
              color="#161411"
              roughness={0.98}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
            <ringGeometry args={[captureRadius, captureRadius + 0.008, 64]} />
            <meshStandardMaterial color="#514136" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </>
  );
}
