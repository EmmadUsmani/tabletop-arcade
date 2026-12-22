import {
  type Camera,
  type Group,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
} from "three";

export function trackHomePointer(
  canvas: HTMLCanvasElement,
  camera: Camera,
  table: Group,
  height: number,
  {
    start,
    move,
    finish,
  }: {
    start: (point: Vector3, event: PointerEvent) => boolean;
    move: (point: Vector3, event: PointerEvent, dragging: boolean) => void;
    finish: (released: boolean, event: PointerEvent) => void;
  },
) {
  const ray = new Raycaster();
  const plane = new Plane(new Vector3(0, 1, 0));
  const screen = new Vector2();
  const hit = new Vector3();
  let captured: number | undefined;

  function project(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    screen.set(
      (2 * (event.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (event.clientY - rect.top)) / rect.height,
    );
    plane.constant = -table.localToWorld(hit.set(0, height, 0)).y;
    ray.setFromCamera(screen, camera);
    return ray.ray.intersectPlane(plane, hit) && table.worldToLocal(hit);
  }

  function down(event: PointerEvent) {
    if (
      event.button !== 0 ||
      event.pointerType === "touch" ||
      captured !== undefined
    )
      return;
    const point = project(event);
    if (!point || !start(point, event)) return;
    captured = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
  }

  function motion(event: PointerEvent) {
    if (
      event.pointerType === "touch" ||
      (captured !== undefined && captured !== event.pointerId)
    )
      return;
    const point = project(event);
    if (point) move(point, event, captured !== undefined);
  }

  function up(event: PointerEvent) {
    if (captured !== event.pointerId) return;
    captured = undefined;
    finish(event.type === "pointerup", event);
  }

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", motion);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("lostpointercapture", up);
  return () => {
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", motion);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
    canvas.removeEventListener("lostpointercapture", up);
    if (captured !== undefined && canvas.hasPointerCapture(captured)) {
      canvas.releasePointerCapture(captured);
    }
    canvas.style.cursor = "";
  };
}
