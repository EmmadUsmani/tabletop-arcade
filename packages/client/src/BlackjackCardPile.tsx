import { useFrame } from "@react-three/fiber";
import { blackjackShoeSize } from "@tabletop-arcade/shared";
import { type RefObject, useLayoutEffect, useRef } from "react";
import { Color, type Group, type InstancedMesh, Object3D } from "three";
import {
  pileCardPose,
  pileCardScale,
  roomCardThickness,
} from "./blackjackLayout";
import { cardLength, cardWidth } from "./homeTableMotion";
import { Card } from "./TablePieces";

export function BlackjackCardPile({
  pile,
  countAt,
  elapsed,
  labelLayer,
}: {
  pile: "shoe" | "discard";
  countAt: (time: number) => number;
  elapsed: RefObject<number>;
  labelLayer: RefObject<HTMLDivElement | null>;
}) {
  const layers = useRef<InstancedMesh>(null);
  const top = useRef<Group>(null);
  const priorCount = useRef(-1);

  useLayoutEffect(() => {
    const mesh = layers.current;
    if (!mesh) return;
    const card = new Object3D();
    const paper = new Color("#fff5dc");
    const edge = new Color("#e2ceae");
    for (let index = 0; index < blackjackShoeSize; index++) {
      const { position, angle } = pileCardPose(pile, index);
      card.position.set(...position);
      card.rotation.y = angle;
      card.updateMatrix();
      mesh.setMatrixAt(index, card.matrix);
      mesh.setColorAt(index, index % 2 === 0 ? paper : edge);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [pile]);

  function showCount() {
    const mesh = layers.current;
    const face = top.current;
    if (!mesh || !face) return;
    const count = Math.min(
      blackjackShoeSize,
      Math.max(0, countAt(elapsed.current)),
    );
    if (count !== priorCount.current) {
      priorCount.current = count;
      mesh.count = Math.max(0, count - 1);
      face.visible = count > 0;
      const { position, angle } = pileCardPose(pile, count - 1);
      face.position.set(...position);
      face.rotation.y = angle;
    }
    const layer = labelLayer.current;
    const attribute = pile === "shoe" ? "shoeCards" : "discardCards";
    if (layer && layer.dataset[attribute] !== String(count))
      layer.dataset[attribute] = String(count);
  }

  useLayoutEffect(showCount);
  useFrame(showCount);

  return (
    <>
      <instancedMesh
        ref={layers}
        args={[undefined, undefined, blackjackShoeSize]}
        frustumCulled={false}
        castShadow
      >
        <boxGeometry
          args={[
            cardWidth * pileCardScale,
            0.045 * pileCardScale * roomCardThickness,
            cardLength * pileCardScale,
          ]}
        />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      <group ref={top}>
        <Card
          position={[0, 0, 0]}
          rank=""
          suit=""
          color="#dfcfab"
          scale={pileCardScale}
          thickness={roomCardThickness}
        />
      </group>
    </>
  );
}
