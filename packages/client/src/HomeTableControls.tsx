import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import {
  type Group,
  MathUtils,
  type Object3D,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Spherical,
  Vector2,
  Vector3,
} from "three";
import {
  cardLength,
  cardWidth,
  chipRadius,
  dragVelocity,
  keepOnFelt,
  slideOnFelt,
  stopped,
  type TablePoint,
} from "./homeTableMotion";
import { sound } from "./sound";

type Piece = {
  object: Object3D;
  radius: number;
  restHeight: number;
  flippable: boolean;
  faceDown: boolean;
  velocity: TablePoint;
};

type Gesture = {
  pointerId: number;
  startX: number;
  startY: number;
  theta: number;
  phi: number;
  piece: Piece | undefined;
  offsetX: number;
  offsetZ: number;
  lastMove: number;
  velocity: TablePoint;
  dragged: boolean;
};

const cardRadius = Math.hypot(cardWidth / 2, cardLength / 2);
const dragThreshold = 5;
const orbitSensitivity = 0.004;
const maxAzimuth = 0.55;
const maxElevationChange = 0.26;
const releaseWindow = 100;

export function HomeTableControls({ root }: { root: RefObject<Group | null> }) {
  const { camera, gl, invalidate } = useThree();
  const { width, height } = useThree(({ size }) => size);
  const pieces = useRef<Piece[]>([]);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    if (width <= 760) {
      const halfWidth = MathUtils.degToRad(28);
      const fit = 2 * Math.atan(Math.tan(halfWidth) / (width / height));
      camera.fov = Math.max(50, MathUtils.radToDeg(fit));
      camera.setViewOffset(width, height, 0, height * 0.15, width, height);
    } else {
      camera.fov = 50;
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, height, invalidate, width]);

  useEffect(() => {
    const tablePieces = root.current;
    if (!tablePieces) return;

    const byObject = new Map<Object3D, Piece>();
    for (const object of tablePieces.children) {
      const flippable = object.userData.flippable === true;
      byObject.set(object, {
        object,
        flippable,
        radius: flippable ? cardRadius : chipRadius + 0.01,
        restHeight: object.position.y,
        faceDown: false,
        velocity: stopped,
      });
    }
    pieces.current = [...byObject.values()];

    const canvas = gl.domElement;
    const orbit = new Spherical().setFromVector3(camera.position);
    const initialPhi = orbit.phi;
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const tablePlane = new Plane(new Vector3(0, 1, 0));
    const hitOnTable = new Vector3();
    let gesture: Gesture | undefined;

    function aimRay(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((event.clientY - rect.top) / rect.height) * 2,
      );
      raycaster.setFromCamera(pointer, camera);
    }

    const pickPiece = () => {
      tablePieces.updateWorldMatrix(true, true);
      const [hit] = raycaster.intersectObjects(tablePieces.children);
      let object = hit?.object;
      while (object && object.parent !== tablePieces) {
        object = object.parent ?? undefined;
      }
      return object && byObject.get(object);
    };

    function updateCursor() {
      canvas.style.cursor = pickPiece() ? "grab" : "move";
    }

    function start(event: PointerEvent) {
      if (event.button !== 0 || event.pointerType === "touch" || gesture)
        return;
      aimRay(event);
      const hit = raycaster.ray.intersectPlane(tablePlane, hitOnTable);
      const piece = hit ? pickPiece() : undefined;
      if (piece) piece.velocity = stopped;

      gesture = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        theta: orbit.theta,
        phi: orbit.phi,
        piece,
        offsetX: piece ? piece.object.position.x - hitOnTable.x : 0,
        offsetZ: piece ? piece.object.position.z - hitOnTable.z : 0,
        lastMove: event.timeStamp,
        velocity: stopped,
        dragged: false,
      };
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
    }

    function move(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      if (!gesture) {
        aimRay(event);
        updateCursor();
        return;
      }
      if (event.pointerId !== gesture.pointerId) return;

      const dx = event.clientX - gesture.startX;
      const dy = event.clientY - gesture.startY;
      if (!gesture.dragged && Math.hypot(dx, dy) < dragThreshold) return;
      gesture.dragged = true;

      const { piece } = gesture;
      if (piece) {
        aimRay(event);
        const hit = raycaster.ray.intersectPlane(tablePlane, hitOnTable);
        if (!hit) return;
        const position = piece.object.position;
        const next = keepOnFelt(
          { x: hit.x + gesture.offsetX, z: hit.z + gesture.offsetZ },
          piece.radius,
        );
        gesture.velocity = dragVelocity(
          position,
          next,
          (event.timeStamp - gesture.lastMove) / 1000,
        );
        gesture.lastMove = event.timeStamp;
        position.x = next.x;
        position.z = next.z;
      } else {
        orbit.theta = MathUtils.clamp(
          gesture.theta - dx * orbitSensitivity,
          -maxAzimuth,
          maxAzimuth,
        );
        orbit.phi = MathUtils.clamp(
          gesture.phi - dy * orbitSensitivity,
          initialPhi - maxElevationChange,
          initialPhi + maxElevationChange,
        );
        camera.position.setFromSpherical(orbit);
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();
      }
      invalidate();
    }

    function finish(event: PointerEvent) {
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      const { dragged, piece, lastMove, velocity } = gesture;
      gesture = undefined;
      if (event.type === "pointerup") {
        if (piece && event.isTrusted) sound.unlock();
        if (piece && dragged && event.timeStamp - lastMove < releaseWindow) {
          piece.velocity = velocity;
        }
        if (piece && dragged) sound.play(piece.flippable ? "slide" : "stack");
        if (piece?.flippable && !dragged) {
          piece.faceDown = !piece.faceDown;
          sound.play("flip");
        }
        aimRay(event);
        updateCursor();
      } else {
        canvas.style.cursor = "";
      }
      invalidate();
    }

    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);
    canvas.addEventListener("lostpointercapture", finish);
    return () => {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", finish);
      canvas.removeEventListener("pointercancel", finish);
      canvas.removeEventListener("lostpointercapture", finish);
      if (gesture && canvas.hasPointerCapture(gesture.pointerId)) {
        canvas.releasePointerCapture(gesture.pointerId);
      }
      canvas.style.cursor = "";
      pieces.current = [];
    };
  }, [camera, gl, invalidate, root]);

  useFrame((_, dt) => {
    // A demand-rendered scene may have been idle for several seconds.
    const delta = Math.min(dt, 1 / 30);
    let moving = false;
    for (const piece of pieces.current) {
      const { object, radius, restHeight, velocity } = piece;
      if (velocity !== stopped) {
        const slide = slideOnFelt(object.position, velocity, radius, delta);
        object.position.x = slide.position.x;
        object.position.z = slide.position.z;
        piece.velocity = slide.velocity;
        moving ||= slide.velocity !== stopped;
      }

      const target = piece.faceDown ? Math.PI : 0;
      if (object.rotation.z !== target) {
        const tilt = MathUtils.damp(object.rotation.z, target, 16, delta);
        const turning = Math.abs(tilt - target) > 0.003;
        object.rotation.z = turning ? tilt : target;
        object.position.y =
          restHeight + (turning ? Math.sin(tilt) * (cardWidth / 2) : 0);
        moving ||= turning;
      }
    }
    if (moving) invalidate();
  });

  return null;
}
