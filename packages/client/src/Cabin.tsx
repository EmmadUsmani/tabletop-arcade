import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  SRGBColorSpace,
} from "three";

export function Cabin() {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ink = c.getContext("2d");
    if (!ink) return;
    ink.fillStyle = "#1a1125";
    ink.fillRect(0, 0, 512, 256);
    for (let x = 0; x < 512; x += 64) {
      ink.fillStyle = x < 256 ? "#ffd396" : "#ffa076";
      ink.fillRect(x, 85, 55, 37);
      ink.fillStyle = "#805572";
      ink.fillRect(x, 114, 55, 8);
      ink.fillStyle = "#ffffed";
      ink.fillRect(x, 42, 46, 9);
    }
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    map.mapping = EquirectangularReflectionMapping;
    scene.environment = map;
    scene.environmentIntensity = 0.64;
    return () => {
      scene.environment = null;
      map.dispose();
    };
  }, [scene]);
  return (
    <directionalLight position={[2, 1, -3]} intensity={2.2} color="#ff9954" />
  );
}
