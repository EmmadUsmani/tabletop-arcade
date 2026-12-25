import {
  type AirHockeyFrame,
  type AirHockeyRoomSnapshot,
  type AirHockeySeat,
  type AirHockeyState,
  airHockeyPushCooldownSteps,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepMs,
  airHockeyTable,
  airHockeyWinningScore,
  clampAirHockeyMallet,
  createAirHockey,
  otherAirHockeySeat,
  stepAirHockey,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { MeshBasicMaterial, MeshPhysicalMaterial } from "three";
import { Plane, Raycaster, Vector3 } from "three";
import type { AirHockeyUpdates } from "../airHockeyUpdates";
import { sound } from "../sound";
import type { LampRig } from "../stage/Stage";
import { halfRinkL, hockeyX, hockeyZ } from "../table/hockeyTable";
import { Ribbon } from "../table/ribbon";
import { CarriageScene, type Seat } from "./CarriageScene";
import type { Pointer, Props } from "./Theatre";

const surface = new Plane(new Vector3(0, 1, 0), -0.02);
const ray = new Raycaster();
const hit = new Vector3();
const temp = new Vector3();
const { malletRadius, puckRadius } = airHockeyTable;
const cooldownMs = airHockeyPushCooldownSteps * airHockeyStepMs;

/**
 * Plays the rink forward between server frames with the same rules the server
 * uses, so your mallet and the puck answer your hand at once. The server's
 * word is final: its frames pull the picture back whenever they differ.
 */
class Rink {
  state: AirHockeyState = createAirHockey();
  readonly drift = { x: 0, y: 0 };
  private carry = 0;
  private trusted = 0;
  private rivalStep: Vector2 = { x: 0, y: 0 };
  onKnock?: (kind: "mallet" | "rail", force: number, at: Vector2, seat?: AirHockeySeat) => void;

  receive(frame: AirHockeyFrame, seat: AirHockeySeat, now: number, mine = true) {
    const rival = otherAirHockeySeat(seat);
    const last = this.state;
    if (frame.rally !== last.rally || frame.serveTicks > 0 || frame.winner !== null) {
      this.state = { ...frame, cornerStallTicks: 0 };
      this.drift.x = this.drift.y = 0;
      this.trusted = 0;
      this.rivalStep = { x: 0, y: 0 };
      return;
    }
    const mallets: [Vector2, Vector2] = [...frame.mallets];
    if (mine) mallets[seat] = last.mallets[seat];
    this.rivalStep = {
      x: (frame.mallets[rival].x - last.mallets[rival].x) * 0.6,
      y: (frame.mallets[rival].y - last.mallets[rival].y) * 0.6,
    };
    if (now < this.trusted) {
      // You have just hit it. The server will agree in a moment.
      this.state = { ...last, mallets, tick: frame.tick };
      return;
    }
    this.drift.x += last.puck.x - frame.puck.x;
    this.drift.y += last.puck.y - frame.puck.y;
    if (Math.hypot(this.drift.x, this.drift.y) > 0.3) this.drift.x = this.drift.y = 0;
    this.state = { ...frame, mallets, cornerStallTicks: 0 };
  }

  advance(seconds: number, seat: AirHockeySeat, target: Vector2 | undefined, now: number) {
    const fade = Math.exp(-seconds * 16);
    this.drift.x *= fade;
    this.drift.y *= fade;
    if (this.state.winner !== null) return;
    this.carry = Math.min(this.carry + seconds * 1000, 100);
    while (this.carry >= airHockeyStepMs) {
      this.carry -= airHockeyStepMs;
      const before = this.state;
      if (before.serveTicks > 0) continue;
      const rival = otherAirHockeySeat(seat);
      const targets: [Vector2, Vector2] = [...before.mallets];
      targets[seat] = target ?? before.mallets[seat];
      targets[rival] = { x: before.mallets[rival].x + this.rivalStep.x, y: before.mallets[rival].y + this.rivalStep.y };
      const next = stepAirHockey(before, targets);
      // Only the server scores. Let the puck rest in the slot until it does.
      if (next.rally !== before.rally) {
        this.state = { ...before, mallets: next.mallets, velocity: { x: 0, y: 0 } };
        continue;
      }
      const jolt = Math.hypot(next.velocity.x - before.velocity.x, next.velocity.y - before.velocity.y);
      if (jolt > 0.14) {
        const near = ([0, 1] as const).find(
          (index) => Math.hypot(next.puck.x - next.mallets[index].x, next.puck.y - next.mallets[index].y) < malletRadius + puckRadius + 0.03,
        );
        if (near === seat) this.trusted = now + 110;
        this.onKnock?.(near === undefined ? "rail" : "mallet", Math.min(1, jolt / 4.5), next.puck, near);
      }
      this.state = next;
    }
  }
}

export class HockeyScene extends CarriageScene<AirHockeyRoomSnapshot> {
  readonly name = "air_hockey";
  protected readonly carriage = "hockey" as const;
  protected readonly rigs: LampRig[] = [
    { at: new Vector3(0, 1.32, 0), color: "#fff0dc", intensity: 4.4, angle: 1.02, penumbra: 0.85, softness: 10 },
  ];
  updates?: AirHockeyUpdates;
  onMove?: (target: Vector2, push?: true) => boolean;
  private readonly rink = new Rink();
  private props?: Props["hockey"];
  private target?: Vector2;
  private frameSeen = -1;
  private rallySeen = -1;
  private pushedAt = -Infinity;
  private pushQueued = false;
  private sent?: Vector2;
  private sendWait = 0;
  private flash = [0, 0];
  private readonly trail = new Ribbon(26, true, 0.0016);
  private readonly wake: { x: number; z: number }[] = [];
  private finished = false;

  constructor(...args: ConstructorParameters<typeof CarriageScene<AirHockeyRoomSnapshot>>) {
    super(...args);
    this.rink.onKnock = (kind, force, at, seat) => this.knock(kind, force, at, seat);
  }

  get seatIndex(): AirHockeySeat {
    return this.room.airHockey?.seats[1].id === this.playerId ? 1 : 0;
  }
  private get side() {
    return this.seatIndex === 0 ? 1 : -1;
  }
  get frameNow() {
    return this.room.airHockey?.frame;
  }
  get paused() {
    return this.room.players.some((player) => player.kind === "human" && !player.connected);
  }
  get active() {
    return this.room.status === "playing" && !this.room.debugAutoplay && !this.paused;
  }

  protected progress() {
    const score = this.frameNow?.score;
    if (this.room.status === "finished") return 1;
    if (!score) return 0;
    return Math.min(0.95, (Math.max(...score) + Math.min(...score) * 0.4) / (airHockeyWinningScore + 1.5));
  }

  protected frame() {
    const { stage } = this.theatre;
    const { world, camera } = stage;
    const fit = Math.max(1, 1.45 / (world.width / world.height));
    camera.position.set(this.side * 2.36 * fit, 1.0 * fit, 0);
    camera.fov = 38;
    camera.lookAt(this.side * 0.02, 0.135, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const d = camera.getWorldDirection(temp);
    world.boxMin.set(-2.7, -0.8, -1.75);
    world.boxMax.set(2.7, 1.6, 1.75);
    world.wallScale = 108;
    world.endScale = 118;
    world.wallTopY = 1.5;
    world.tableBox.set(1.05, 0.62, 0, 0);
    stage.exposure = 0.98;
    stage.sunStrength = 3.2;
    stage.environmentStrength = 0.9;
    stage.view = {
      deep: true,
      eye: camera.position,
      yaw: Math.atan2(-d.x, -d.z),
      pitch: -Math.asin(d.y),
      focal: world.height / 2 / Math.tan((19 * Math.PI) / 180),
      wallCenter: 88,
      wallTop: 0,
      land: 170,
      horizon: 158,
      shiftX: 0,
      shiftY: 0,
    };
  }

  protected furnish() {
    void this.theatre.prop("hockey").then((props) => {
      if (this.theatre.scene !== this) return;
      this.props = props;
      props.table.position.x = 0;
      props.contact.mesh.visible = true;
      this.theatre.add(props.table, props.puck, ...props.mallets, props.contact.mesh, this.trail.mesh);
    });
  }

  override setRoom(room: AirHockeyRoomSnapshot, playerId: string) {
    const before = this.frameNow;
    super.setRoom(room, playerId);
    const frame = room.airHockey?.frame;
    if (!frame) {
      this.finished = false;
      this.rallySeen = -1;
      return;
    }
    if (before && frame.rally !== before.rally && before.rally >= 0) this.rallyEnded(frame);
    if (frame.winner === null) this.finished = false;
    else if (!this.finished && before && before.winner === null) this.arrive(frame);
    if (frame.winner !== null) this.finished = true;
    this.changed();
  }

  private rallyEnded(frame: AirHockeyFrame) {
    const { stage, sparks } = this.theatre;
    this.target = undefined;
    this.wake.length = 0;
    if (frame.lastGoal === null) return;
    const mine = frame.lastGoal === this.seatIndex;
    sound.goal(mine);
    this.theatre.shake = 1;
    const scoredAt = otherAirHockeySeat(frame.lastGoal);
    this.flash[scoredAt] = 1;
    const end = stage.project(temp.set((scoredAt === 0 ? 1 : -1) * halfRinkL, 0.05, 0));
    const x = end.x;
    const y = Math.min(stage.world.height - 24, end.y);
    sparks.burst(x, y, 34, mine ? 170 : 120, mine ? ["star", "spark", "dot", "star"] : ["dot", "spark"], 0.9, 140);
    for (const actor of this.actors.values()) actor.feel(mine ? "sad" : "happy", 2.2, mine ? undefined : "cheer", mine ? "sweat" : "star");
  }

  private arrive(frame: AirHockeyFrame) {
    const { journey, stage, sparks } = this.theatre;
    journey.target = 0;
    const won = frame.winner === this.seatIndex;
    if (won) {
      sparks.confetti(stage.world.width, 150);
      window.setTimeout(() => sound.fanfare(), 350);
    } else window.setTimeout(() => sound.lament(), 350);
    window.setTimeout(() => sound.whistle(), 1500);
    for (const actor of this.actors.values()) actor.feel(won ? "sad" : "happy", 9, won ? undefined : "cheer");
  }

  private knock(kind: "mallet" | "rail", force: number, at: Vector2, seat?: AirHockeySeat) {
    const { stage, sparks } = this.theatre;
    if (kind === "mallet") sound.malletHit(force);
    else sound.railHit(force);
    if (force < 0.22) return;
    const p = stage.project(temp.set(hockeyX(at.y), 0.02, hockeyZ(at.x)));
    sparks.burst(p.x, p.y, Math.round(3 + force * 9), 50 + force * 90, ["spark", "dot", "dot"], 0.3, 0);
    if (kind === "mallet" && force > 0.6) this.theatre.shake = Math.max(this.theatre.shake, (force - 0.6) * 0.8);
    if (seat !== undefined && seat !== this.seatIndex && force > 0.5)
      for (const actor of this.actors.values()) actor.feel("happy", 0.5);
  }

  protected seatFor(): Seat {
    const { stage } = this.theatre;
    const rival = otherAirHockeySeat(this.seatIndex);
    const mallet = this.rink.state.mallets[rival];
    const x = -this.side * 1.36;
    const z = hockeyZ(mallet.x) * 0.55;
    const p = stage.project(temp.set(x, 0.3, z));
    return { x: p.x, y: p.y, at: new Vector3(x, 0.5, z) };
  }

  override pointer(event: Pointer) {
    if (!this.active) return;
    if (event.kind === "move" || event.kind === "down") {
      ray.setFromCamera(event.ndc, this.theatre.stage.camera);
      if (ray.ray.intersectPlane(surface, hit))
        this.target = clampAirHockeyMallet(this.seatIndex, { x: -hit.z, y: hit.x });
    }
    if (event.kind === "down" && event.button === 0 && event.onTable) this.push();
  }

  override key(event: KeyboardEvent) {
    if (!this.active) return;
    const step = 0.05 * this.side;
    const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const by = move[event.key];
    if (by) {
      const from = this.target ?? this.rink.state.mallets[this.seatIndex];
      this.target = clampAirHockeyMallet(this.seatIndex, { x: from.x + by[0], y: from.y + by[1] });
    } else if (event.key === " ") {
      if (!event.repeat) this.push();
    } else return;
    event.preventDefault();
  }

  push() {
    const now = performance.now();
    if (now - this.pushedAt < cooldownMs) return;
    this.pushedAt = now;
    this.pushQueued = true;
  }

  receive(frame: AirHockeyFrame, now: number) {
    if (frame.tick === this.frameSeen && frame.rally === this.rallySeen) return;
    this.frameSeen = frame.tick;
    this.rallySeen = frame.rally;
    this.rink.receive(frame, this.seatIndex, now, this.active && !!this.target);
  }

  protected play(seconds: number, now: number) {
    const { theatre, props } = this;
    const { stage } = theatre;
    const seat = this.seatIndex;
    if (this.updates) this.receive(this.updates.latest, now);
    const serving = (this.rink.state.serveTicks ?? 0) > 0;
    const pushing = now - this.pushedAt < airHockeyPushSteps * airHockeyStepMs;
    const target = this.active && this.target ? (pushing ? airHockeyPushTarget(seat, this.target) : this.target) : undefined;
    if (this.room.status === "playing") this.rink.advance(seconds, seat, target, now);

    this.sendWait -= seconds * 1000;
    if (this.active && !serving && this.target && this.sendWait <= 0 && (this.target !== this.sent || this.pushQueued)) {
      if (this.onMove?.(this.target, this.pushQueued ? true : undefined)) {
        this.sent = this.target;
        this.pushQueued = false;
        this.sendWait = airHockeyStepMs * 1.4;
      }
    }

    const { state, drift } = this.rink;
    const px = hockeyX(state.puck.y + drift.y);
    const pz = hockeyZ(state.puck.x + drift.x);
    for (const actor of this.actors.values()) {
      actor.pose = "stand";
      actor.watching = stage.project(temp.set(px, 0, pz)).x;
    }
    theatre.drawCast(this.actors.values(), seconds);
    this.drawBoard();
    this.placePins();
    if (!props) return;
    props.puck.position.set(px, 0.0012, pz);
    props.puck.rotation.y += Math.hypot(state.velocity.x, state.velocity.y) * seconds * 5;
    const speed = Math.hypot(state.velocity.x, state.velocity.y);
    (props.puck.material as MeshPhysicalMaterial).emissiveIntensity = 0.08 + Math.min(1, speed / 4) * 0.55;
    props.contact.begin();
    props.contact.add(px, pz, 0.115);
    for (const index of [0, 1] as const) {
      const at = state.mallets[index];
      const x = hockeyX(at.y);
      const z = hockeyZ(at.x);
      props.mallets[index].position.set(x, 0, z);
      props.contact.add(x, z, 0.235);
    }
    props.contact.end();
    const tail = this.wake[0];
    if (tail && Math.hypot(tail.x - px, tail.z - pz) > 0.2) this.wake.length = 0;
    this.wake.unshift({ x: px, z: pz });
    if (this.wake.length > 16) this.wake.pop();
    if (speed > 1.1 && this.room.status === "playing")
      this.trail.draw(this.wake, (t) => puckRadius * 1.7 * (1 - t), [1.6, 0.35, 0.12], (t) => (1 - t) * Math.min(0.42, (speed - 1.1) * 0.17));
    else this.trail.clear();
    for (const index of [0, 1] as const) {
      this.flash[index] = Math.max(0, (this.flash[index] ?? 0) - seconds * 0.75);
      const light = props.goalLights[index];
      if (!light) continue;
      const f = this.flash[index] ?? 0;
      const on = f > 0 && Math.sin(now * 0.03) > -0.3 ? 5 : 1.1;
      (light.material as MeshBasicMaterial).color.set(index === 0 ? "#ff7a35" : "#43d8cf").multiplyScalar(on);
    }
  }

  /** The scoreboard is part of the pixel half: a lamp board hung from the roof. */
  private drawBoard() {
    const { theatre } = this;
    const { stage, sheets } = theatre;
    const { overlays, width } = stage.world;
    const frame = this.frameNow;
    const y = -1 + Math.round(theatre.journey.sway * 30);
    const boardX = (side: number) => Math.round(width / 2) + (side === 0 ? -122 : 76);
    for (const side of [0, 1]) overlays.push({ sheet: sheets.numerals, u: 0, v: 34, w: 46, h: 50, x: boardX(side), y, at: new Vector3(0, 1.1, 0.6), lift: 0.4 });
    if (!frame) return;
    const seat = this.seatIndex;
    for (const [side, index] of [seat, otherAirHockeySeat(seat)].entries()) {
      const flashing = (this.flash[otherAirHockeySeat(index)] ?? 0) > 0 && Math.sin(performance.now() * 0.02) < 0;
      overlays.push({ sheet: sheets.numerals, u: frame.score[index] * 21, v: 0, w: 20, h: 33, x: boardX(side) + 13, y: y + 11, unlit: true, lift: flashing ? -4 : 0 });
    }
  }

  private placePins() {
    const { theatre } = this;
    const { width } = theatre.stage.world;
    theatre.pin("score-you", width / 2 - 99, 50);
    theatre.pin("score-them", width / 2 + 99, 50);
    const p = theatre.stage.project(temp.set(-this.side * 1.36, 0.3, 0));
    theatre.pin("empty", p.x, p.y - 8, this.room.status === "waiting" && this.others().length === 0);
    for (const player of this.others()) theatre.pin(`seat:${player.id}`, 0, 0, false);
  }
}
