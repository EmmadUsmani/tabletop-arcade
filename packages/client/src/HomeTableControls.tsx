import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import {
  type Group,
  MathUtils,
  type Object3D,
  Plane,
  Raycaster,
  Spherical,
  Vector2,
  Vector3,
} from "three";
import { homeTablePose } from "./homeTableFlight";
import {
  cardLength,
  cardWidth,
  chipRadius,
  chipRestHeight,
  chipStackSpacing,
  dragVelocity,
  homeChipSupport,
  homeChipsAbove,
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
  cardWidth: number;
  faceDown: boolean;
  velocity: TablePoint;
  flight?: { from: Vector3; to: Vector3; progress: number };
};

type Gesture = {
  pointerId: number;
  startX: number;
  startY: number;
  theta: number;
  phi: number;
  piece: Piece | undefined;
  deck: boolean;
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

function spillChips(
  base: Vector3,
  chips: readonly Piece[],
  velocity: TablePoint,
) {
  const above = homeChipsAbove(
    base,
    chips
      .filter(({ velocity }) => velocity === stopped)
      .map(({ object }) => object.position),
  );
  let index = 0;
  for (const chip of chips) {
    if (!above.includes(chip.object.position)) continue;
    const angle = Math.atan2(velocity.z, velocity.x) + 2.4 * index;
    chip.restHeight = chipRestHeight;
    chip.velocity = { x: 5 * Math.cos(angle), z: 5 * Math.sin(angle) };
    index += 1;
  }
  return index > 0;
}

export function HomeTableControls({
  root,
  deck,
  deal,
  interactive,
}: {
  root: RefObject<Group | null>;
  deck: RefObject<Group | null>;
  deal: RefObject<(() => void) | null>;
  interactive: boolean;
}) {
  const { camera, gl, invalidate } = useThree();
  const pieces = useRef(new Map<Object3D, Piece>());
  const grabbed = useRef<Piece>(undefined);

  useLayoutEffect(() => {
    const tablePieces = root.current;
    if (!tablePieces) return;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    for (const object of tablePieces.children) {
      if (pieces.current.has(object)) continue;
      const isCard = object.userData.flippable === true;
      const size = (object.userData.size as number | undefined) ?? 1;
      const [x, y, z] =
        (object.userData.dealFrom as [number, number, number] | undefined) ??
        [];
      const piece: Piece = {
        object,
        radius: isCard ? cardRadius * size : chipRadius + 0.01,
        restHeight: object.position.y,
        cardWidth: isCard ? cardWidth * size : 0,
        faceDown: object.rotation.z === Math.PI,
        velocity: stopped,
      };
      if (x !== undefined && !reducedMotion) {
        const from = new Vector3(x, y, z);
        piece.flight = { from, to: object.position.clone(), progress: 0 };
        object.position.copy(from);
      }
      pieces.current.set(object, piece);
    }
    invalidate();
  });

  useEffect(() => {
    const tablePieces = root.current;
    const shoe = deck.current;
    if (!interactive || !tablePieces || !shoe) return;

    const canvas = gl.domElement;
    const parked = homeTablePose("blackjack");
    const orbit = new Spherical().setFromVector3(
      camera.position.clone().sub(parked.target),
    );
    const initialPhi = new Spherical().setFromVector3(
      parked.position.clone().sub(parked.target),
    ).phi;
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

    function pickPiece() {
      if (!tablePieces) return;
      tablePieces.updateWorldMatrix(true, true);
      const [hit] = raycaster.intersectObjects(tablePieces.children);
      let object = hit?.object;
      while (object && object.parent !== tablePieces) {
        object = object.parent ?? undefined;
      }
      const piece = object && pieces.current.get(object);
      return piece?.flight ? undefined : piece;
    }

    function pickDeck() {
      if (!shoe) return false;
      shoe.updateWorldMatrix(true, true);
      return raycaster.intersectObject(shoe).length > 0;
    }

    function updateCursor() {
      canvas.style.cursor = pickPiece()
        ? "grab"
        : pickDeck()
          ? "pointer"
          : "move";
    }

    function start(event: PointerEvent) {
      if (event.button !== 0 || event.pointerType === "touch" || gesture)
        return;
      aimRay(event);
      const hit = raycaster.ray.intersectPlane(tablePlane, hitOnTable);
      const piece = hit ? pickPiece() : undefined;
      const onDeck = !piece && pickDeck();
      if (piece) piece.velocity = stopped;
      grabbed.current = piece;
      gesture = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        theta: orbit.theta,
        phi: orbit.phi,
        piece,
        deck: onDeck,
        offsetX: piece ? piece.object.position.x - hitOnTable.x : 0,
        offsetZ: piece ? piece.object.position.z - hitOnTable.z : 0,
        lastMove: event.timeStamp,
        velocity: stopped,
        dragged: false,
      };
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = onDeck ? "pointer" : "grabbing";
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
        if (piece.cardWidth === 0 && !gesture.dragged) {
          const chips = [...pieces.current.values()].filter(
            ({ cardWidth }) => cardWidth === 0,
          );
          spillChips(position, chips, gesture.velocity);
        }
        gesture.lastMove = event.timeStamp;
        position.x = next.x;
        position.z = next.z;
      } else if (!gesture.deck) {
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
        camera.position.setFromSpherical(orbit).add(parked.target);
        camera.lookAt(parked.target);
        camera.updateMatrixWorld();
      }
      gesture.dragged = true;
      invalidate();
    }

    function dropChip(piece: Piece) {
      const positions = [...pieces.current.values()]
        .filter(
          (other) =>
            other !== piece &&
            other.cardWidth === 0 &&
            other.velocity === stopped,
        )
        .map(({ object }) => object.position);
      const position = piece.object.position;
      const support = homeChipSupport(position, positions);
      piece.restHeight = support
        ? support.y + chipStackSpacing
        : chipRestHeight;
      if (support) {
        position.x = support.x;
        position.z = support.z;
        piece.velocity = stopped;
      }
    }

    function finish(event: PointerEvent) {
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      const { dragged, piece, lastMove, velocity, deck: onDeck } = gesture;
      gesture = undefined;
      grabbed.current = undefined;
      if (event.type === "pointerup") {
        if ((piece || onDeck) && event.isTrusted) sound.unlock();
        if (onDeck && !dragged) deal.current?.();
        if (piece && dragged) {
          if (event.timeStamp - lastMove < releaseWindow)
            piece.velocity = velocity;
          if (piece.cardWidth === 0) dropChip(piece);
          sound.play(piece.cardWidth ? "slide" : "stack");
        }
        if (piece?.cardWidth && !dragged) {
          piece.faceDown = !piece.faceDown;
          sound.play("flip");
        }
        aimRay(event);
        updateCursor();
      } else {
        if (piece && dragged && piece.cardWidth === 0) dropChip(piece);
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
      if (gesture?.dragged && gesture.piece?.cardWidth === 0) {
        dropChip(gesture.piece);
      }
      grabbed.current = undefined;
      canvas.style.cursor = "";
    };
  }, [camera, deal, deck, gl, interactive, invalidate, root]);

  useFrame((_, dt) => {
    if (!interactive) return;
    // A demand-rendered scene may have been idle for several seconds.
    const delta = Math.min(dt, 1 / 30);
    let moving = false;
    const chips = [...pieces.current.values()].filter(
      ({ cardWidth }) => cardWidth === 0,
    );
    for (const piece of pieces.current.values()) {
      const { object, radius, restHeight, velocity, cardWidth, flight } = piece;
      if (flight) {
        flight.progress = Math.min(1, flight.progress + delta / 0.38);
        const progress = MathUtils.smoothstep(flight.progress, 0, 1);
        object.position.lerpVectors(flight.from, flight.to, progress);
        object.position.y += 0.42 * Math.sin(Math.PI * progress);
        if (progress === 1) delete piece.flight;
        else moving = true;
        continue;
      }

      if (velocity !== stopped) {
        const slide = slideOnFelt(object.position, velocity, radius, delta);
        if (cardWidth === 0 && Math.hypot(velocity.x, velocity.z) > 0.85) {
          for (const stack of chips) {
            if (
              stack === piece ||
              stack.velocity !== stopped ||
              stack === grabbed.current
            )
              continue;
            const base = stack.object.position;
            const distance = Math.hypot(
              slide.position.x - base.x,
              slide.position.z - base.z,
            );
            if (
              distance < 2 * chipRadius &&
              distance <
                Math.hypot(
                  object.position.x - base.x,
                  object.position.z - base.z,
                )
            ) {
              if (spillChips(base, chips, velocity)) moving = true;
            }
          }
        }
        object.position.x = slide.position.x;
        object.position.z = slide.position.z;
        piece.velocity = slide.velocity;
        moving ||= slide.velocity !== stopped;
      }

      if (cardWidth) {
        const target = piece.faceDown ? Math.PI : 0;
        if (object.rotation.z !== target) {
          const tilt = MathUtils.damp(object.rotation.z, target, 16, delta);
          const turning = Math.abs(tilt - target) > 0.003;
          object.rotation.z = turning ? tilt : target;
          object.position.y =
            restHeight + (turning ? Math.sin(tilt) * (cardWidth / 2) : 0);
          moving ||= turning;
        }
      } else if (piece !== grabbed.current) {
        const height = MathUtils.damp(object.position.y, restHeight, 16, delta);
        const dropping = Math.abs(height - restHeight) > 0.002;
        object.position.y = dropping ? height : restHeight;
        const tilt = MathUtils.damp(
          object.rotation.z,
          dropping ? velocity.x * 0.18 : 0,
          18,
          delta,
        );
        const turning = Math.abs(tilt) > 0.005;
        object.rotation.z = turning ? tilt : 0;
        moving ||= dropping || turning;
      }
    }
    if (moving) invalidate();
  });

  return null;
}
