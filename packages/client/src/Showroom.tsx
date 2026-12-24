import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  airHockeyTable,
  poolTable,
  type RoomGame,
} from "@tabletop-arcade/shared";
import { useRef } from "react";
import { type Group, MathUtils } from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { Contact, Finish, Reflections } from "./Club";
import { PoolBallModel } from "./PoolPieces";
import { Card, ChipStack } from "./TablePieces";

function Display({ game }: { game: RoomGame }) {
  const root = useRef<Group>(null);
  const { width, height } = useThree((s) => s.size);
  const entered = useRef({ game, elapsed: 1 });
  const narrow = width / height < 1.1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  useFrame(({ camera, pointer, clock }, dt) => {
    if (!root.current) return;
    if (entered.current.game !== game) entered.current = { game, elapsed: 0 };
    entered.current.elapsed += dt;
    const blend = reduced
      ? 1
      : MathUtils.smootherstep(entered.current.elapsed, 0, 0.54);
    root.current.position.y = 0.46 * (1 - blend);
    const t = reduced ? 0 : clock.elapsedTime;
    root.current.rotation.y = MathUtils.damp(
      root.current.rotation.y,
      reduced ? 0 : pointer.x * 0.115 + Math.sin(t * 0.36) * 0.055,
      5,
      dt,
    );
    const pitch =
      (game === "blackjack" ? 0.96 : game === "pool" ? 0.43 : 0.54) +
      (reduced ? 0 : pointer.y * 0.055);
    const distance = (narrow ? 10 : 8) + 0.95 * (1 - blend);
    camera.position.set(
      0,
      0.7 + distance * Math.sin(pitch),
      distance * Math.cos(pitch),
    );
    camera.lookAt(0, 0.7, 0);
  });
  return (
    <>
      <Reflections />
      <hemisphereLight args={["#d5edff", "#44312b", 0.45]} />
      <directionalLight
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.00018}
        shadow-normalBias={0.005}
        shadow-radius={5}
        color="#ffe1be"
        position={[-4, 7, 3]}
        intensity={2}
      />
      <pointLight
        position={[3.4, 4, -2]}
        intensity={58}
        color={game === "air_hockey" ? "#6bcfff" : "#fff6de"}
      />
      <mesh position={[0, -0.002, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[70, 70]} />
        <Finish
          repeat={38}
          color={
            game === "pool"
              ? "#157676"
              : game === "blackjack"
                ? "#125746"
                : "#436894"
          }
        />
      </mesh>
      <group
        position={
          narrow
            ? [0.4, 0, -1.9]
            : [
                (width / height) * (game === "air_hockey" ? 1.21 : 1.065),
                0,
                game === "pool" ? 0 : -0.48,
              ]
        }
        ref={root}
      >
        {game === "pool" ? (
          <>
            {(
              [
                [8, 0, 0.75, 0],
                [3, -1.65, -0.55, -0.88],
                [9, 1.86, -0.1, 0.51],
                [2, -0.25, -2.14, 0.49],
                [6, 2, -2.45, -0.19],
              ] as const
            ).map(([n, x, z, a]) => (
              <group
                key={n}
                position={[x, 0, z]}
                rotation={[0, a, 0]}
                scale={1 / poolTable.ballRadius}
              >
                <PoolBallModel number={n} position={{ x: 0, y: 0 }} />
              </group>
            ))}
            <group rotation-y={-0.21} position={[-1, 0.19, 2.38]}>
              <mesh rotation-z={Math.PI / 2} castShadow>
                <cylinderGeometry args={[0.15, 0.24, 16, 40]} />
                <Finish wood color="#f2b679" repeat={1} />
              </mesh>
              {[-0.4, -0.32, -0.24, 0.2].map((x) => (
                <mesh key={x} position-x={x} rotation-z={Math.PI / 2}>
                  <cylinderGeometry
                    args={[0.202, 0.202, x === 0.2 ? 0.72 : 0.04, 40]}
                  />
                  <meshStandardMaterial
                    color={x === 0.2 ? "#101115" : "#eebd74"}
                    metalness={0.45}
                    roughness={0.23}
                  />
                </mesh>
              ))}
            </group>
          </>
        ) : game === "blackjack" ? (
          <group scale={1.58} rotation-y={-0.13}>
            <Card
              rank="A"
              suit="♠"
              position={[-0.5, 0.027, 0.14]}
              color="#131725"
              angle={0.22}
            />
            <Card
              rank="K"
              suit="♥"
              position={[0.15, 0.075, 0.24]}
              color="#c71421"
              angle={-0.31}
            />
            <ChipStack
              position={[1, 0, -0.53]}
              count={10}
              color="#ae1a14"
              accent="#ffe5ae"
            />
            <ChipStack
              position={[0.45, 0, -0.94]}
              count={6}
              color="#142339"
              accent="#fff4cf"
            />
            <ChipStack
              position={[1.12, 0, 0.2]}
              count={3}
              color="#d68b19"
              accent="#fff3d6"
            />
          </group>
        ) : (
          <>
            <group
              scale={1.38 / airHockeyTable.malletRadius}
              position={[0.32, 0, 0.15]}
            >
              <AirHockeyMallet position={{ x: 0, y: 0 }} seat={0} />
            </group>
            <group
              scale={1.15 / airHockeyTable.malletRadius}
              position={[-1.5, 0, -2.24]}
            >
              <AirHockeyMallet position={{ x: 0, y: 0 }} seat={1} />
            </group>
            <group
              scale={0.74 / airHockeyTable.puckRadius}
              position={[-1.42, 0, 1.5]}
            >
              <AirHockeyPuck position={{ x: 0, y: 0 }} />
            </group>
            <mesh rotation-x={-Math.PI / 2}>
              <ringGeometry args={[2.64, 2.7, 96]} />
              <meshStandardMaterial color="#e9f4ff" />
            </mesh>
            <group position={[0, 0.001, 0]}>
              <Contact size={4} />
            </group>
          </>
        )}
      </group>
    </>
  );
}
export default function Showroom({ game }: { game: RoomGame }) {
  return (
    <Canvas
      shadows="percentage"
      camera={{ fov: 32, position: [0, 4, 7] }}
      dpr={[1, 1.25]}
    >
      <Display game={game} />
    </Canvas>
  );
}
