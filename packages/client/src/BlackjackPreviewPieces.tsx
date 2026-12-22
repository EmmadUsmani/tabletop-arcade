import { useRef } from "react";
import type { Group } from "three";
import { HomeTableControls } from "./HomeTableControls";
import { Card, ChipStack } from "./TablePieces";

export function BlackjackPreviewPieces({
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
