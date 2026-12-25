import {
  createPoolGame,
  type PoolPlayback,
  type PoolRoomSnapshot,
  type PoolShot,
  type PoolVector,
  placePoolCueBall,
  poolIdentityOrientation,
  poolShotTargets,
  poolTable,
  previewPoolAim,
  samplePoolPlayback,
} from "@tabletop-arcade/shared";
import {
  Mesh,
  MeshBasicMaterial,
  Plane,
  Quaternion,
  Raycaster,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import { sound } from "../sound";
import type { LampRig } from "../stage/Stage";
import {
  ballPose,
  pocketCenters,
  poolX,
  poolZ,
  tableX,
  tableY,
} from "../table/poolTable";
import { Ribbon } from "../table/ribbon";
import { CarriageScene, type Seat } from "./CarriageScene";
import { type Knock, readKnocks } from "./poolReplay";
import type { Pointer, Props } from "./Theatre";

const { length, width, ballRadius: r } = poolTable;
const headSpot = { x: length / 4, y: width / 2 };
const cloth = new Plane(new Vector3(0, 1, 0), -r);
const ray = new Raycaster();
const hit = new Vector3();
const temp = new Vector3();
const look = new Vector3();
const spin = new Quaternion();
const waitingRack: (PoolVector | undefined)[] = [];
for (const { number, position } of createPoolGame(["a", "b"], () => 0.4).balls)
  waitingRack[number] = position;
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export class PoolScene extends CarriageScene<PoolRoomSnapshot> {
  readonly name = "pool";
  protected readonly carriage = "billiard" as const;
  protected readonly rigs: LampRig[] = [0, -0.66, 0.66].map((x, index) => ({
    at: new Vector3(x, 1.02, 0),
    color: "#ffe4bc",
    intensity: index === 0 ? 4 : 3.7,
    angle: 1.02,
    penumbra: 1,
    softness: 11,
    lean: x * 0.35,
    shade: 0.17,
    gleam: 16,
  }));

  /** What you have lined up. Angles run counter-clockwise in table space. */
  angle = 0;
  power = 0;
  tip: PoolVector = { x: 0, y: 0 };
  /** Power for the Shoot button, for anyone not using the mouse. */
  setting = 0.55;
  down = false;
  placing = false;
  spot: PoolVector = headSpot;
  pulling = false;
  onShoot?: (shot: PoolShot) => void;
  onPlace?: (position: PoolVector) => void;
  localTime: (serverTime: number) => number = () => performance.now();

  private props?: Props["billiard"];
  private revision = -1;
  private pullFrom = { x: 0, y: 0 };
  private dip = 0;
  private playback?: PoolPlayback;
  private startsAt = 0;
  private knocks: Knock[] = [];
  private sampled?: ReturnType<typeof samplePoolPlayback>;
  private readonly drops = new Map<
    number,
    {
      at: number;
      x: number;
      z: number;
      px: number;
      pz: number;
      vx: number;
      vz: number;
    }
  >();
  private struck = false;
  private shotPower = 0.5;
  private shotAngle = 0;
  private shotTip: PoolVector = { x: 0, y: 0 };
  private shownAngle = 0;
  private practice = 0;
  private lookX = 0;
  private lateFor?: string;
  private readonly guide = {
    line: new Ribbon(4),
    object: new Ribbon(4),
    cue: new Ribbon(48),
  };
  private readonly ghost = new Mesh(
    new RingGeometry(r - 0.0016, r, 48),
    new MeshBasicMaterial({
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  private readonly ghostBall = new Mesh(
    new SphereGeometry(r, 32, 20),
    new MeshBasicMaterial({
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  private readonly halo = new Mesh(
    new RingGeometry(0.052, 0.057, 48).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: "#fff0c0",
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );

  // The room ------------------------------------------------------------

  get state() {
    return this.room.pool?.state;
  }
  get summary() {
    return this.room.pool?.playback ? undefined : this.room.pool?.shotSummary;
  }
  get myTurn() {
    return (
      this.room.status === "playing" &&
      !this.room.debugAutoplay &&
      this.state?.turnId === this.playerId &&
      !this.summary &&
      !this.room.pool?.playback
    );
  }
  get cueBall() {
    return this.state?.balls.find(({ number }) => number === 0)?.position;
  }
  get canPlace() {
    return this.myTurn && !!(this.state?.isBreak || this.state?.ballInHand);
  }
  get canAim() {
    return this.myTurn && !!this.cueBall && !this.placing;
  }
  get legalSpot() {
    return (
      !!this.state && !!placePoolCueBall(this.state, this.playerId, this.spot)
    );
  }
  get shot(): PoolShot {
    return {
      direction: { x: Math.cos(this.angle), y: Math.sin(this.angle) },
      power: Math.max(0.01, this.power || this.setting),
      tipOffset: this.tip,
    };
  }
  /** The aim to share with everyone else, or null while the ball is in hand. */
  get shared() {
    return this.canAim ? this.shot : null;
  }

  protected progress() {
    const balls = this.state?.balls.length;
    if (this.room.status === "finished") return 1;
    if (!balls) return 0;
    const all = this.state?.mode === "9-ball" ? 10 : 16;
    return Math.min(0.92, ((all - balls) / (all - 1)) * 1.05);
  }

  override setRoom(room: PoolRoomSnapshot, playerId: string) {
    const finished =
      room.status === "finished" && this.room.status === "playing";
    super.setRoom(room, playerId);
    const pool = room.pool;
    if (!pool) {
      this.revision = -1;
      this.playback = undefined;
      return;
    }
    if (pool.playback && pool.playback.startsAt !== this.playback?.startsAt)
      this.beginShot(pool.playback);
    if (!pool.playback && this.playback) this.endShot();
    if (pool.revision !== this.revision && !pool.playback) {
      const first = this.revision < 0;
      this.revision = pool.revision;
      this.pulling = false;
      this.power = 0;
      const cue = this.cueBall;
      this.placing = this.myTurn && !cue;
      if (!cue) this.spot = headSpot;
      if (cue) {
        this.angle = this.openingAngle(cue);
        if (first) this.shownAngle = this.angle;
      }
      this.down = false;
      this.lateFor = undefined;
    }
    if (this.myTurn && this.lateFor !== `${pool.revision}`) {
      this.lateFor = `${pool.revision}`;
      this.placing = !this.cueBall;
      if (this.cueBall) this.angle = this.openingAngle(this.cueBall);
      if (!this.state?.isBreak || this.room.players.length)
        sound.play("turn", 0.7);
    }
    if (finished) this.arrive();
    this.changed();
  }

  private openingAngle(cue: PoolVector) {
    const state = this.state;
    if (!state) return 0;
    const targets = poolShotTargets(state);
    let best = Infinity;
    let angle = 0;
    for (const { number, position } of state.balls) {
      if (!targets.includes(number)) continue;
      const d = Math.hypot(position.x - cue.x, position.y - cue.y);
      if (d < best) {
        best = d;
        angle = Math.atan2(position.y - cue.y, position.x - cue.x);
      }
    }
    return angle;
  }

  private beginShot(playback: PoolPlayback) {
    const mine = this.state?.turnId === this.playerId;
    const aim = this.room.pool?.aim;
    this.playback = playback;
    this.startsAt = this.localTime(playback.startsAt);
    this.sampled = samplePoolPlayback(playback, 0);
    this.knocks = readKnocks(playback);
    this.drops.clear();
    this.struck = false;
    this.pulling = false;
    if (!mine) {
      const first = playback.frames[0]?.[0];
      const after = playback.frames[2]?.[0];
      if (first && after)
        this.shotAngle = Math.atan2(after[1] - first[1], after[0] - first[0]);
      this.shotPower = aim?.power ?? 0.5;
      this.shotTip = aim?.tipOffset ?? { x: 0, y: 0 };
    }
  }

  private endShot() {
    this.playback = undefined;
    this.sampled = undefined;
    this.drops.clear();
    this.tip = { x: 0, y: 0 };
    const summary = this.summary;
    const shot = this.room.pool?.state.lastShot;
    if (!summary || !shot) return;
    const shooter = this.actors.get(shot.shooterId);
    if (shot.fouls.length) {
      shooter?.feel("sad", 2.4, "think", "sweat");
      sound.refuse();
    } else if (shot.pocketed.length)
      shooter?.feel("happy", 2.4, "cheer", "star");
  }

  private arrive() {
    const { journey, stage, sparks } = this.theatre;
    journey.target = 0;
    const winner = this.state?.winnerId;
    for (const [id, actor] of this.actors)
      actor.feel(
        id === winner ? "happy" : "calm",
        9,
        id === winner ? "cheer" : undefined,
        id === winner ? "star" : undefined,
      );
    sparks.confetti(stage.world.width, 130);
    if (winner === this.playerId) sound.fanfare();
    else sound.lament();
    window.setTimeout(() => sound.whistle(), 900);
  }

  // Controls ------------------------------------------------------------

  private onCloth(pointer: Pointer) {
    ray.setFromCamera(pointer.ndc, this.theatre.stage.camera);
    if (!ray.ray.intersectPlane(cloth, hit)) return;
    return { x: tableX(hit.x), y: tableY(hit.z) };
  }

  override pointer(event: Pointer) {
    if (event.kind === "wheel") {
      if (this.canAim && !this.pulling) this.getDown(event.dy < 0);
      return;
    }
    if (
      event.kind === "cancel" ||
      (event.kind === "down" && event.button === 2)
    ) {
      if (this.pulling) {
        this.pulling = false;
        this.power = 0;
        this.changed();
      }
      return;
    }
    if (event.kind === "up") {
      if (event.button === 0 && this.pulling) this.release();
      return;
    }
    if (!this.myTurn) return;
    if (this.placing) {
      const at = this.onCloth(event);
      if (at && event.onTable) {
        const right = this.state?.isBreak ? headSpot.x : length - r;
        this.spot = {
          x: Math.min(right, Math.max(r, at.x)),
          y: Math.min(width - r, Math.max(r, at.y)),
        };
      }
      if (event.kind === "down" && event.button === 0 && event.onTable)
        this.confirmSpot();
      return;
    }
    const cue = this.cueBall;
    if (!cue) return;
    if (event.kind === "down" && event.button === 0 && event.onTable) {
      const at = this.onCloth(event);
      if (
        !this.down &&
        this.canPlace &&
        at &&
        Math.hypot(at.x - cue.x, at.y - cue.y) < 0.07
      ) {
        this.pickUp();
        return;
      }
      this.pulling = true;
      this.power = 0;
      this.pullFrom = { x: event.x, y: event.y };
      this.changed();
      return;
    }
    if (event.kind !== "move") return;
    if (this.pulling) {
      // Pull the mouse back along the cue, as if it were the cue.
      let back = { x: 0, y: 1 };
      if (!this.down) {
        const from = this.theatre.stage.project(
          temp.set(poolX(cue.x), r, poolZ(cue.y)),
        );
        const fx = from.x;
        const fy = from.y;
        const to = this.theatre.stage.project(
          temp.set(
            poolX(cue.x - Math.cos(this.angle) * 0.2),
            r,
            poolZ(cue.y - Math.sin(this.angle) * 0.2),
          ),
        );
        const l = Math.hypot(to.x - fx, to.y - fy) || 1;
        back = { x: (to.x - fx) / l, y: (to.y - fy) / l };
      }
      const dx = event.x - this.pullFrom.x;
      const dy = event.y - this.pullFrom.y;
      // Straight down works too, unless down is where the cue is pointing.
      const pull = Math.max(dx * back.x + dy * back.y, back.y > -0.35 ? dy : 0);
      const before = Math.floor(this.power * 12);
      this.power = Math.min(1, Math.max(0, pull / 250));
      if (Math.floor(this.power * 12) > before)
        sound.chip([[180 + this.power * 420, 0.018]], 0.02);
      return;
    }
    if (!event.onTable) return;
    if (this.down) {
      this.angle -= event.dx * 0.00062;
      return;
    }
    const at = this.onCloth(event);
    if (at && Math.hypot(at.x - cue.x, at.y - cue.y) > 0.06)
      this.angle = Math.atan2(at.y - cue.y, at.x - cue.x);
  }

  override key(event: KeyboardEvent) {
    if (!this.myTurn) return;
    const key = event.key.toLowerCase();
    if (this.placing) {
      const step = event.shiftKey ? 0.05 : 0.01;
      const move = {
        arrowleft: [-step, 0],
        arrowright: [step, 0],
        arrowup: [0, step],
        arrowdown: [0, -step],
      }[key];
      if (move) {
        event.preventDefault();
        const right = this.state?.isBreak ? headSpot.x : length - r;
        this.spot = {
          x: Math.min(right, Math.max(r, this.spot.x + (move[0] as number))),
          y: Math.min(
            width - r,
            Math.max(r, this.spot.y + (move[1] as number)),
          ),
        };
        this.changed();
      } else if (key === "enter" || key === " ") {
        event.preventDefault();
        this.confirmSpot();
      }
      return;
    }
    const fine = event.shiftKey ? 0.02 : 0.0018;
    if (key === "arrowleft") this.angle += fine;
    else if (key === "arrowright") this.angle -= fine;
    else if (key === "arrowup") this.setting = Math.min(1, this.setting + 0.05);
    else if (key === "arrowdown")
      this.setting = Math.max(0.05, this.setting - 0.05);
    else if (key === "v" || key === " ") {
      if (!event.repeat) this.getDown(!this.down);
    } else if (key === "enter") {
      if (!event.repeat) this.shoot(this.setting);
    } else if (key === "w") this.spinTo(this.tip.x, this.tip.y + 0.1);
    else if (key === "s") this.spinTo(this.tip.x, this.tip.y - 0.1);
    else if (key === "a") this.spinTo(this.tip.x - 0.1, this.tip.y);
    else if (key === "d") this.spinTo(this.tip.x + 0.1, this.tip.y);
    else return;
    event.preventDefault();
    this.changed();
  }

  spinTo(x: number, y: number) {
    const l = Math.max(1, Math.hypot(x, y) / 0.96);
    this.tip = {
      x: Math.round((x / l) * 100) / 100,
      y: Math.round((y / l) * 100) / 100,
    };
    this.changed();
  }

  getDown(down: boolean) {
    if (this.down === down) return;
    this.down = down;
    sound.tick();
    this.changed();
  }

  pickUp() {
    if (!this.canPlace) return;
    this.placing = true;
    this.down = false;
    if (this.cueBall) this.spot = this.cueBall;
    this.changed();
  }

  confirmSpot() {
    if (!this.legalSpot) {
      sound.refuse();
      return;
    }
    sound.ballClick(0.15);
    this.placing = false;
    this.onPlace?.(this.spot);
    this.changed();
  }

  private release() {
    this.pulling = false;
    const { power } = this;
    if (power < 0.045) {
      this.power = 0;
      this.changed();
      return;
    }
    this.shoot(power);
  }

  shoot(power: number) {
    if (!this.canAim) return;
    this.shotAngle = this.angle;
    this.shotPower = power;
    this.shotTip = this.tip;
    this.onShoot?.({ ...this.shot, power });
    this.power = 0;
    this.changed();
  }

  // The picture ---------------------------------------------------------

  protected frame() {
    const { stage } = this.theatre;
    const { world, camera } = stage;
    const cue = this.aimedFrom();
    const angle = this.lineAngle();
    const t = smooth(this.dip);
    const fit = Math.max(1, 1.55 / (world.width / world.height));
    // Standing back from the table, drifting a little with the play.
    camera.position.set(this.lookX * 0.55, 1.62 * fit, 2.95 * fit);
    look.set(this.lookX * 0.3, 0.07, -0.05);
    let fov = 32;
    if (t > 0 && cue) {
      const dx = Math.cos(angle);
      const dz = -Math.sin(angle);
      const x = poolX(cue.x);
      const z = poolZ(cue.y);
      // Ease back with the cue so that its tip never leaves the picture.
      const draw = this.power * 0.2;
      temp.set(
        x - dx * (0.62 + draw),
        0.255 + draw * 0.12,
        z - dz * (0.62 + draw),
      );
      camera.position.lerp(temp, t);
      temp.set(x + dx * 0.55, -0.045, z + dz * 0.55);
      look.lerp(temp, t);
      fov += (38 - this.power * 4 - fov) * t;
    }
    camera.fov = fov;
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const d = camera.getWorldDirection(temp);
    world.boxMin.set(-4.4, -0.8, -1.9);
    world.boxMax.set(4.4, 1.6, 1.9);
    world.wallScale = 120;
    world.wallTopY = 1.62;
    world.tableBox.set(1.45, 0.8, 0, 0);
    stage.exposure = 1.1;
    stage.sunStrength = 5.5;
    stage.environmentStrength = 0.8;
    const rail = stage.project(look.set(0, 0.04, -0.82)).y;
    stage.view = {
      deep: t > 0,
      depth: smooth((this.dip - 0.18) / 0.4),
      eye: camera.position,
      yaw: Math.atan2(-d.x, -d.z),
      pitch: -Math.asin(d.y),
      focal: world.height / 2 / Math.tan((fov * Math.PI) / 360),
      wallCenter: 88,
      wallTop: Math.round(1000 + rail - 156) - 1000,
      land: Math.round(rail) + 4,
      // Keep the low view's horizon put while the standing one follows the rail.
      horizon: Math.round(rail) - 158,
      shiftX: Math.round(this.lookX * 50),
      shiftY: 0,
    };
  }

  /** The cue ball the current picture is about. */
  private aimedFrom(): PoolVector | undefined {
    const first = this.playback?.frames[0]?.[0];
    if (first) return { x: first[0] / 10_000, y: first[1] / 10_000 };
    return this.cueBall;
  }
  private lineAngle() {
    return this.playback
      ? this.shotAngle
      : this.myTurn
        ? this.angle
        : this.shownAngle;
  }

  protected furnish() {
    void this.theatre.prop("billiard").then((props) => {
      if (this.theatre.scene !== this) return;
      this.props = props;
      props.table.position.x = 0;
      props.contact.mesh.visible = true;
      this.theatre.add(
        props.table,
        ...props.balls,
        props.cue,
        props.contact.mesh,
      );
      this.theatre.add(
        this.guide.line.mesh,
        this.guide.object.mesh,
        this.guide.cue.mesh,
        this.ghost,
        this.ghostBall,
        this.halo,
      );
    });
  }

  protected seatFor(index: number, count: number): Seat | null {
    const id = this.others()[index]?.id;
    const shooter = this.state?.turnId === id && this.room.status === "playing";
    // Onlookers spread along the far side and leave room for the shooter.
    const slots =
      count === 1
        ? [0.62]
        : Array.from(
            { length: count },
            (_, k) => -1.15 + (2.3 * k) / (count - 1),
          );
    let x = slots[index] ?? 0;
    const cue = this.aimedFrom();
    if (shooter && cue && !this.room.pool?.state.winnerId) {
      const angle = this.lineAngle();
      x = Math.min(1.3, Math.max(-1.3, poolX(cue.x) - Math.cos(angle) * 0.85));
    }
    const actor = id ? this.actors.get(id) : undefined;
    // They walk; they don't jump.
    const now = actor && actor.present > 0.05 ? actor.at.x : x;
    const walked = now + Math.max(-0.016, Math.min(0.016, x - now));
    const { stage } = this.theatre;
    temp.set(walked, 0.25, -1.12).applyMatrix4(stage.camera.matrixWorldInverse);
    if (temp.z > -0.7) return null;
    const p = stage.project(look.set(walked, 0.25, -1.12));
    if (p.x < -80 || p.x > stage.world.width + 80) return null;
    return {
      x: p.x,
      y:
        p.y +
        (Math.abs(x - now) > 0.02 &&
        Math.sin(this.theatre.journey.clock * 14) > 0
          ? -1
          : 0),
      at: new Vector3(walked, 0.4, -1.12),
    };
  }

  protected play(seconds: number, now: number) {
    const { theatre, props } = this;
    const { stage } = theatre;
    const { world } = stage;
    const elapsed = this.playback ? now - this.startsAt : 0;
    // Stay down on your own shot for a moment, then stand up and watch.
    const wantDown = this.playback
      ? this.down && elapsed < 620
      : this.down && this.canAim;
    this.dip +=
      Math.sign((wantDown ? 1 : 0) - this.dip) *
      Math.min(Math.abs((wantDown ? 1 : 0) - this.dip), seconds / 0.62);

    const aim = this.room.pool?.aim;
    if (!this.myTurn && aim && !this.playback) {
      const goal = Math.atan2(aim.direction.y, aim.direction.x);
      const gap = Math.atan2(
        Math.sin(goal - this.shownAngle),
        Math.cos(goal - this.shownAngle),
      );
      this.shownAngle += gap * (1 - Math.exp(-seconds * 4.5));
    } else if (this.myTurn) this.shownAngle = this.angle;

    const centre = world.width / 2;
    let focus = centre;
    if (props) focus = this.drawBalls(props, now, elapsed) ?? focus;
    const shooter = this.state?.turnId;
    for (const [id, actor] of this.actors) {
      actor.pose = "stand";
      actor.thinking = id === shooter && !this.playback && !this.room.pool?.aim;
      actor.watching = focus;
    }
    const cueNow = this.cueBall;
    if (cueNow && !this.playback)
      focus = stage.project(temp.set(poolX(cueNow.x), r, poolZ(cueNow.y))).x;
    theatre.drawCast(this.actors.values(), seconds);
    const rail = stage.project(temp.set(0, 0.04, -0.82)).y;
    if (this.dip < 0.98)
      world.overlays.push({
        sheet: theatre.sheets.lamps,
        u: 150,
        v: 0,
        w: 150,
        h: 84,
        x: Math.round(
          centre - 75 + theatre.journey.sway * 200 - this.lookX * 60,
        ),
        y: Math.round(rail - 148 - smooth(this.dip) * 120),
        at: new Vector3(0, 1.35, 0.5),
      });
    if (props) {
      this.drawCue(props, now, elapsed);
      this.drawGuide();
    }
    this.placePins();
  }

  private drawBalls(props: Props["billiard"], now: number, elapsed: number) {
    const { stage, sparks } = this.theatre;
    const state = this.state;
    props.contact.begin();
    let focus: number | undefined;
    let sum = 0;
    let weight = 0;
    if (this.playback && elapsed >= 0) {
      if (!this.struck) {
        this.struck = true;
        sound.cueStrike(this.shotPower);
      }
      while (this.knocks[0] && this.knocks[0].at <= elapsed) {
        const knock = this.knocks.shift() as Knock;
        const x = poolX(knock.x);
        const z = poolZ(knock.y);
        const p = stage.project(temp.set(x, r, z));
        if (knock.kind === "ball") {
          sound.ballClick(knock.force);
          if (knock.force > 0.45) {
            sparks.burst(
              p.x,
              p.y,
              Math.round(knock.force * 8),
              70 * knock.force,
              ["spark", "dot"],
              0.28,
              0,
            );
            this.theatre.shake = Math.max(
              this.theatre.shake,
              (knock.force - 0.45) * 0.9,
            );
          }
        } else if (knock.kind === "cushion") sound.cushion(knock.force);
        else {
          sound.pocket();
          let best = pocketCenters[0] as (typeof pocketCenters)[number];
          for (const pocket of pocketCenters)
            if (
              Math.hypot(pocket.x - x, pocket.z - z) <
              Math.hypot(best.x - x, best.z - z)
            )
              best = pocket;
          this.drops.set(knock.ball, {
            at: now,
            x,
            z,
            px: best.x,
            pz: best.z,
            vx: 0,
            vz: 0,
          });
          sparks.burst(
            p.x,
            p.y,
            7,
            55,
            knock.ball === 0 ? ["dot"] : ["star", "spark", "dot"],
            0.6,
            90,
          );
          if (knock.ball > 0)
            sound.chip(
              [
                [784, 0.05],
                [1175, 0.08],
              ],
              0.045,
            );
          for (const actor of this.actors.values())
            actor.feel(knock.ball === 0 ? "sad" : "happy", 1.2);
        }
      }
      this.sampled = samplePoolPlayback(this.playback, elapsed);
    }
    const waiting = !state;
    for (const [number, ball] of props.balls.entries()) {
      const drop = this.drops.get(number);
      if (drop) {
        // Over the lip and down.
        const t = (now - drop.at) / 1000;
        const pull = 1 - Math.exp(-t * 16);
        ball.visible = t < 0.4;
        ball.position.set(
          drop.x + (drop.px - drop.x) * pull,
          r - Math.min(0.12, 4.2 * t * t),
          drop.z + (drop.pz - drop.z) * pull,
        );
        ball.rotation.x += 0.2;
        continue;
      }
      const pose = this.playback ? this.sampled?.(number) : undefined;
      const live = state?.balls.find((other) => other.number === number);
      const lifted = number === 0 && this.placing;
      const at = lifted ? this.spot : this.playback ? pose : live?.position;
      ball.visible = !!at && !(this.playback && !pose);
      if (waiting) {
        // The rack waits on the table while the carriage fills up.
        const rack = waitingRack[number];
        ball.visible = !!rack;
        if (rack) {
          ball.position.set(poolX(rack.x), r, poolZ(rack.y));
          ballPose(ball, number);
          props.contact.add(poolX(rack.x), poolZ(rack.y), 0.078);
        }
        continue;
      }
      if (!at) continue;
      const x = poolX(at.x);
      const z = poolZ(at.y);
      const float = lifted ? 0.012 + Math.sin(now * 0.005) * 0.003 : 0;
      const speed = Math.hypot(x - ball.position.x, z - ball.position.z);
      if (this.playback && speed > 0.0004) {
        sum += x * speed;
        weight += speed;
      }
      ball.position.set(x, r + float, z);
      const o =
        pose?.orientation ?? live?.orientation ?? poolIdentityOrientation;
      // Simulation z points up; three's y does. Fixed pose first, so that a
      // fresh rack shows its numbers.
      ballPose(ball, number);
      spin.set(o.x, o.z, -o.y, o.w);
      ball.quaternion.premultiply(spin);
      props.contact.add(x, z, lifted ? 0.1 : 0.078);
    }
    props.contact.end();
    const goal = weight
      ? Math.max(-0.5, Math.min(0.5, (sum / weight) * 0.45))
      : 0;
    this.lookX += (goal - this.lookX) * 0.018;
    if (weight) focus = stage.project(temp.set(sum / weight, r, 0)).x;
    const lift = this.placing;
    this.halo.visible = lift || (this.canPlace && !this.down);
    if (this.halo.visible) {
      const at = lift ? this.spot : this.cueBall;
      if (at) this.halo.position.set(poolX(at.x), 0.0016, poolZ(at.y));
      this.halo.material.color.set(
        lift && !this.legalSpot ? "#ff5a3c" : "#ffedb0",
      );
      const pulse = 1 + Math.sin(now * 0.005) * 0.08;
      this.halo.scale.setScalar(pulse);
    }
    return focus;
  }

  private drawCue(props: Props["billiard"], now: number, elapsed: number) {
    const from = this.aimedFrom();
    const { cue } = props;
    const live = this.room.status === "playing" && !this.summary;
    const aiming = this.myTurn ? !this.placing : !!this.room.pool?.aim;
    cue.visible = live && !!from && (this.playback ? elapsed < 420 : aiming);
    if (!cue.visible || !from) return;
    const angle = this.lineAngle();
    const tip = this.playback
      ? this.shotTip
      : this.myTurn
        ? this.tip
        : (this.room.pool?.aim?.tipOffset ?? this.tip);
    let gap = 0.022;
    let lift = 0;
    if (this.playback) {
      const pull = 0.03 + this.shotPower * 0.26;
      if (elapsed < -130) gap = 0.022 + pull * smooth((elapsed + 480) / 350);
      else if (elapsed < 0)
        gap = (0.022 + pull) * (1 - ((elapsed + 130) / 130) ** 2);
      else {
        gap = -Math.min(0.09, elapsed * 0.0012) * (0.4 + this.shotPower);
        lift = smooth((elapsed - 160) / 260) * 0.14;
      }
    } else if (this.myTurn)
      gap +=
        this.power * 0.26 +
        (this.pulling ? 0 : (Math.sin(now * 0.0021) * 0.5 + 0.5) * 0.008);
    else {
      this.practice += 0.016;
      gap += 0.02 + (Math.sin(this.practice * 3.1) * 0.5 + 0.5) * 0.055;
    }
    const dx = Math.cos(angle);
    const dz = -Math.sin(angle);
    const x = poolX(from.x);
    const z = poolZ(from.y);
    // Tilt the butt up far enough to clear the rail behind it.
    const alongX = dx > 0 ? (x + 1.27) / dx : dx < 0 ? (x - 1.27) / dx : 9;
    const alongZ = dz > 0 ? (z + 0.635) / dz : dz < 0 ? (z - 0.635) / dz : 9;
    const clear = Math.max(0.04, Math.min(alongX, alongZ));
    const tiltUp =
      Math.min(0.42, Math.max(0.062, Math.atan2(0.034 - tip.y * 0.01, clear))) +
      lift;
    const side = tip.x * r * 0.62;
    const reach = r + gap;
    cue.position.set(
      x - dx * reach - dz * side,
      r + tip.y * r * 0.62 + lift * 0.4 + reach * Math.tan(tiltUp) * 0.2,
      z - dz * reach + dx * side,
    );
    cue.rotation.set(0, Math.atan2(dz, -dx), tiltUp);
  }

  private drawGuide() {
    const { line, object, cue } = this.guide;
    const from = this.cueBall;
    const shot = this.myTurn
      ? this.placing
        ? undefined
        : this.shot
      : this.room.pool?.aim;
    const show =
      this.room.aimGuide &&
      !this.playback &&
      !this.summary &&
      this.room.status === "playing" &&
      from &&
      shot;
    const state = this.state;
    const angle = this.lineAngle();
    const preview =
      show && state
        ? previewPoolAim(state.balls, {
            ...shot,
            direction: { x: Math.cos(angle), y: Math.sin(angle) },
          })
        : undefined;
    this.ghost.visible = this.ghostBall.visible = !!preview;
    if (!preview || !from || !state) {
      line.clear();
      object.clear();
      cue.clear();
      return;
    }
    const at = ({ x, y }: PoolVector) => ({ x: poolX(x), z: poolZ(y) });
    const legal = poolShotTargets(state).includes(preview.objectBall);
    const tint: [number, number, number] = legal
      ? [1.5, 1.4, 1.1]
      : [1.7, 0.32, 0.2];
    line.draw(
      [at(from), at(preview.ghost)],
      () => 0.0034,
      tint,
      (t) => 0.25 + t * 0.35,
    );
    object.draw(
      [at(preview.contact), at(preview.objectEnd)],
      () => 0.0052,
      [1.9, 1.25, 0.45],
      (t) => 0.95 - t * 0.7,
    );
    cue.draw(
      preview.cuePath.map(at),
      () => 0.0052,
      [0.55, 1.5, 1.5],
      (t) => 0.9 - t * 0.7,
    );
    const g = at(preview.ghost);
    this.ghostBall.position.set(g.x, r, g.z);
    this.ghost.position.set(g.x, r, g.z);
    this.ghost.quaternion.copy(this.theatre.stage.camera.quaternion);
    this.ghost.material.color.setRGB(...tint);
    this.ghostBall.material.color.setRGB(...tint);
  }

  private placePins() {
    const { theatre } = this;
    const { stage } = theatre;
    for (const player of this.others()) {
      const actor = this.actors.get(player.id);
      theatre.pin(
        `seat:${player.id}`,
        actor?.x ?? 0,
        (actor?.y ?? 0) - 98,
        !!actor && actor.present > 0.3 && actor.y > 90 && this.dip < 0.5,
      );
    }
    const count = this.others().length;
    if (count < 5) {
      const p = stage.project(temp.set(count === 0 ? 0 : -0.62, 0.25, -1.12));
      theatre.pin("empty", p.x, p.y - 14, this.room.status === "waiting");
    }
    const from = this.placing ? this.spot : this.cueBall;
    if (from) {
      const p = stage.project(temp.set(poolX(from.x), r, poolZ(from.y)));
      theatre.pin("cue", p.x, p.y);
    }
  }
}
