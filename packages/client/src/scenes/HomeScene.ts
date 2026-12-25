import type { Passenger, RoomGame } from "@tabletop-arcade/shared";
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { sound } from "../sound";
import { Actor } from "../stage/Cast";
import type { LampRig } from "../stage/Stage";
import { cardCell } from "../table/cards";
import { chipThickness } from "../table/chips";
import { ballPose } from "../table/poolTable";
import type { CarriageName } from "../world/ramps";
import type { SpriteDraw } from "../world/World";
import type { GameScene, Theatre } from "./Theatre";

export const homeGames: RoomGame[] = ["blackjack", "pool", "air_hockey"];
const cars: CarriageName[] = ["card", "billiard", "hockey"];
/** Art pixels from one carriage to the next, and per metre of real table. */
const pitch = 384;
const perMetre = 100;
const distance = 12;
const tilt = 0.3;

const lamps: Record<CarriageName, LampRig> = {
  card: {
    at: new Vector3(0, 1.3, 0.1),
    color: "#ffd9a8",
    intensity: 9,
    angle: 1.05,
    penumbra: 0.8,
    softness: 9,
  },
  billiard: {
    at: new Vector3(0, 1.2, 0.05),
    color: "#ffe6c0",
    intensity: 9.5,
    angle: 1.05,
    penumbra: 0.8,
    softness: 9,
  },
  hockey: {
    at: new Vector3(0, 1.4, 0.05),
    color: "#fff1dc",
    intensity: 7.5,
    angle: 1.0,
    penumbra: 0.8,
    softness: 9,
  },
};

/** The platform: the train stands here with its carriages lit, waiting. */
export class HomeScene implements GameScene {
  readonly name = "home";
  selected = 0;
  look: Passenger = "fox";
  /** Slides the ticket desk's customer out of the way of a ticket. */
  busy = false;
  private at = 0;
  private you = new Actor("fox");
  private readonly riders: { actor: Actor; car: number; x: number }[];
  private readonly loaded = new Set<number>();
  private puff = 0;
  private wave = 4;

  constructor(private readonly theatre: Theatre) {
    const order: Passenger[] = [
      "bear",
      "owl",
      "walrus",
      "hare",
      "mouse",
      "cat",
      "frog",
      "fox",
    ];
    this.riders = [
      { car: 0, x: -86, look: "badger" as const },
      { car: 0, x: 70, look: order[0] as Passenger },
      { car: 1, x: -70, look: order[2] as Passenger },
      { car: 1, x: 88, look: order[5] as Passenger },
      { car: 2, x: -84, look: order[4] as Passenger },
      { car: 2, x: 84, look: order[6] as Passenger },
    ].map(({ look, ...rest }) => ({ actor: new Actor(look), ...rest }));
  }

  enter() {
    const { theatre } = this;
    const { stage, journey } = theatre;
    this.at = this.selected * pitch;
    this.you = new Actor(this.look);
    journey.board("card", 0.3, false);
    journey.target = 0;
    theatre.dress("card");
    stage.world.undress(theatre.countries.card);
    stage.world.wallScale = 100;
    stage.world.boxMin.set(-6, -0.8, -1.9);
    stage.world.boxMax.set(6, 1.6, 1.9);
    stage.exposure = 1.06;
    stage.sunStrength = 0;
    stage.environmentStrength = 0.8;
    stage.setLamps(
      cars.map((car, index) => {
        const rig = lamps[car];
        return { ...rig, at: rig.at.clone().setX((index * pitch) / perMetre) };
      }),
      false,
    );
    stage.world.lampAt.set(0, 1.35, 0.2);
    void this.furnish();
  }

  /** Lays each table for show, nearest carriage first. */
  private async furnish() {
    const { theatre } = this;
    const order = [0, 1, 2].sort(
      (a, b) => Math.abs(a - this.selected) - Math.abs(b - this.selected),
    );
    for (const index of order) {
      const x = (index * pitch) / perMetre;
      if (index === 0) {
        const { table, cards, chips, contact } = await theatre.prop("card");
        if (theatre.scene !== this) return;
        table.position.x = x;
        theatre.add(table, cards.mesh, chips.group);
        contact.mesh.visible = false;
        const m = new Matrix4();
        const q = new Quaternion();
        const e = new Euler();
        const one = new Vector3(1.35, 1.35, 1.35);
        cards.begin();
        chips.begin();
        const hand = (
          cells: number[],
          hx: number,
          hz: number,
          turn: number,
        ) => {
          for (const [i, cell] of cells.entries())
            cards.add(
              cell,
              m.compose(
                new Vector3(x + hx + (i - 0.5) * 0.09, 0.002 + i * 0.002, hz),
                q.setFromEuler(e.set(0, turn - i * 0.08, 0)),
                one,
              ),
            );
        };
        hand(
          [
            cardCell({ rank: "A", suit: "spades" }),
            cardCell({ rank: "K", suit: "hearts" }),
          ],
          0,
          0.34,
          0.05,
        );
        hand(
          [
            cardCell({ rank: "7", suit: "diamonds" }),
            cardCell({ rank: "4", suit: "clubs" }),
          ],
          0.86,
          0.02,
          0.1,
        );
        hand(
          [
            cardCell({ rank: "Q", suit: "clubs" }),
            cardCell({ rank: "9", suit: "hearts" }),
          ],
          -0.86,
          0.02,
          -0.1,
        );
        const stack = (
          values: readonly (1 | 5 | 25 | 100)[],
          sx: number,
          sz: number,
        ) => {
          for (const [i, value] of values.entries())
            chips.add(
              value,
              m.compose(
                new Vector3(x + sx, i * chipThickness * 1.35, sz),
                q.setFromEuler(e.set(0, i * 2.1, 0)),
                one,
              ),
            );
        };
        stack([25, 25, 5, 5, 5, 5], 0.36, 0.42);
        stack([100, 100, 25, 25, 25], 0.47, 0.36);
        stack([5, 5, 5], 0, 0.13);
        stack([25, 5, 5], 0.9, 0.22);
        stack([100, 5, 1, 1], -0.9, 0.22);
        cards.end();
        chips.end();
      } else if (index === 1) {
        const { table, balls, cue, contact } = await theatre.prop("billiard");
        if (theatre.scene !== this) return;
        table.position.x = x;
        const rest: Record<number, [number, number]> = {
          0: [-0.42, 0.2],
          1: [0.12, -0.18],
          3: [0.55, 0.06],
          6: [0.86, -0.32],
          8: [0.3, 0.28],
          10: [-0.86, -0.24],
          13: [0.72, 0.34],
          14: [-0.1, -0.4],
          15: [1.02, 0.12],
        };
        contact.begin();
        for (const [number, ball] of balls.entries()) {
          const place = rest[number];
          ball.visible = !!place;
          if (!place) continue;
          ball.position.set(x + place[0], 0.0286, place[1]);
          ballPose(ball, number);
          contact.add(x + place[0], place[1], 0.078);
          theatre.add(ball);
        }
        contact.end();
        contact.mesh.visible = true;
        cue.position.set(x - 0.5, 0.034, 0.235);
        cue.rotation.set(0, Math.PI + 0.42, 0.07);
        cue.visible = true;
        theatre.add(table, contact.mesh, cue);
      } else {
        const { table, puck, mallets, contact } = await theatre.prop("hockey");
        if (theatre.scene !== this) return;
        table.position.x = x;
        puck.position.set(x + 0.16, 0.001, 0.1);
        mallets[0].position.set(x + 0.66, 0, 0.1);
        mallets[1].position.set(x - 0.7, 0, -0.08);
        contact.begin();
        for (const [cx, cz, size] of [
          [0.16, 0.1, 0.12],
          [0.66, 0.1, 0.24],
          [-0.7, -0.08, 0.24],
        ] as const)
          contact.add(x + cx, cz, size);
        contact.end();
        theatre.add(table, puck, ...mallets, contact.mesh);
      }
      // The carriage side hides the legs, so don't let them show under it.
      theatre.stage.scene.traverse((part) => {
        if (part.name === "leg") part.visible = false;
      });
      this.loaded.add(index);
      theatre.stage.refreshShadows();
      // Let the page breathe between tables.
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
  }

  leave() {
    const { scene } = this.theatre.stage;
    scene.traverse((part) => {
      if (part.name === "leg") part.visible = true;
    });
    for (const child of [...scene.children])
      if (!("isLight" in child) && child.type !== "Object3D")
        scene.remove(child);
    this.loaded.clear();
  }

  select(index: number) {
    const next = Math.max(0, Math.min(2, index));
    if (next === this.selected) return;
    this.selected = next;
    sound.tick();
  }

  key(event: KeyboardEvent) {
    if (event.key === "ArrowLeft") this.select(this.selected - 1);
    else if (event.key === "ArrowRight") this.select(this.selected + 1);
  }

  update(seconds: number) {
    const {
      theatre,
      theatre: { stage, sheets, journey, sparks },
    } = this;
    const { world } = stage;
    const { width: W, height: H } = world;
    this.at +=
      (this.selected * pitch - this.at) * (1 - Math.exp(-seconds * 5.5));
    if (Math.abs(this.selected * pitch - this.at) < 0.4)
      this.at = this.selected * pitch;
    // Everything slides by whole pixels, the real tables included.
    const scroll = Math.round(this.at);
    const ground = H - 62;
    const top = ground - 181;
    world.scroll.y += scroll * 0.03;
    world.scroll.z += scroll * 0.1;
    world.scroll.w += scroll * 0.3;
    stage.view = {
      ...stage.view,
      deep: false,
      wallTop: 0,
      wallCenter: 0,
      land: ground - 62,
      focal: 1200,
    };

    const camera = stage.camera;
    camera.fov = (2 * Math.atan(H / 2 / (perMetre * distance)) * 180) / Math.PI;
    const row = top + 36 + 60;
    const up = (row - H / 2) / perMetre;
    camera.position.set(
      scroll / perMetre,
      Math.sin(tilt) * distance + up * Math.cos(tilt),
      Math.cos(tilt) * distance - up * Math.sin(tilt),
    );
    camera.rotation.set(-tilt, 0, 0);
    camera.updateProjectionMatrix();

    const back = world.sprites;
    const front: SpriteDraw[] = world.overlays;
    const lampY = sheets.lamps.height;
    for (const [index, car] of cars.entries()) {
      const x = Math.round(W / 2) - 192 + index * pitch - scroll;
      if (x > W || x + 384 < 0) continue;
      const bank = index as 0 | 1 | 2;
      back.push({
        sheet: sheets[`wall-${car}`],
        u: index === 1 ? 0 : 16,
        v: index === 2 ? 26 : 34,
        w: 324,
        h: 104,
        x: x + 30,
        y: top + 32,
        at: new Vector3(0, 0.55, -1.3),
        bank,
      });
      for (const rider of this.riders) {
        if (rider.car !== index) continue;
        const { actor } = rider;
        actor.x = x + 192 + rider.x;
        actor.y = top + 78;
        actor.floor = top + 128;
        actor.at.set(rider.x / perMetre, 0.5, -0.95);
        actor.lift = 0;
        actor.watching =
          this.selected === index
            ? null
            : x + (index < this.selected ? 800 : -400);
        actor.update(seconds);
        actor.draw(back, front, sheets.critters, sheets.bits, journey.clock, 0);
      }
      back.push({
        sheet: sheets.lamps,
        u: index * 150,
        v: 0,
        w: 150,
        h: lampY,
        x: x + 192 - 75,
        y: top - (index === 2 ? 14 : 22),
        at: new Vector3(0, 1.25, 0.3),
        bank,
      });
      front.push({
        sheet: sheets.shells,
        u: index * 384,
        v: 0,
        w: 384,
        h: 188,
        x,
        y: top,
        at: new Vector3((x + 192 - W / 2) / 170, 0.6, 1.3),
        lift: 0.9,
      });
    }
    const engineX = Math.round(W / 2) - 192 - scroll - 312;
    if (engineX > -330)
      front.push({
        sheet: sheets.engine,
        u: 0,
        v: 0,
        w: 320,
        h: 188,
        x: engineX,
        y: top,
        at: new Vector3(-0.9, 0.6, 1.3),
        lift: 0.9,
      });
    this.puff -= seconds;
    if (this.puff <= 0) {
      this.puff = 0.5 + Math.random() * 0.4;
      if (engineX > -60) sparks.steam(engineX + 56, top + 16, 2, 8, 30, 2.2);
      if (Math.random() < 0.4)
        sparks.steam(Math.random() * W, ground - 4, 2, 30, 12, 1.6);
    }

    // Platform furniture, a little nearer than the train.
    const near = Math.round(scroll * 1.25);
    const paving = sheets.platform;
    const lampLight = new Vector3(0, 0.2, 1.1);
    for (let x = -((near % 128) + 128) % 128; x < W; x += 128)
      front.push({
        sheet: paving,
        u: 0,
        v: 0,
        w: 128,
        h: 62,
        x,
        y: ground,
        at: lampLight,
        lift: -0.4,
      });
    for (const post of [-196, 284, 764, 1244]) {
      const x = Math.round(W / 2) + post - near;
      if (x > -40 && x < W + 10)
        front.push({
          sheet: paving,
          u: 132,
          v: 0,
          w: 34,
          h: 150,
          x,
          y: ground - 138,
          at: new Vector3(0, 0.7, 0.9),
        });
    }
    for (const [kind, px] of [
      ["trunk", 250],
      ["trunk", 1190],
      ["bench", 660],
    ] as const) {
      const x = Math.round(W / 2) + px - near;
      if (x > -90 && x < W)
        front.push({
          sheet: paving,
          u: 236,
          v: kind === "trunk" ? 0 : 48,
          w: kind === "trunk" ? 62 : 84,
          h: kind === "trunk" ? 44 : 40,
          x,
          y: ground + 14 - (kind === "trunk" ? 44 : 36),
          at: new Vector3(0, 0.5, 0.9),
        });
    }
    // The name of the place hangs over everything.
    const signX = Math.round(W / 2) - 165;
    for (const x of [signX + 40, signX + 288])
      front.push({
        sheet: sheets.lamps,
        u: 74,
        v: 0,
        w: 2,
        h: 20,
        x,
        y: -12,
        unlit: true,
      });
    front.push({
      sheet: paving,
      u: 0,
      v: 154,
      w: 330,
      h: 58,
      x: signX,
      y: -2,
      unlit: true,
    });
    const chase = Math.floor(journey.clock * 6);
    for (let k = 0; k < 40; k++) {
      const lit = (k + chase) % 5 !== 0;
      for (const y of [6, 47])
        front.push({
          sheet: sheets.bits,
          u: 6 * 16 + 7,
          v: 7,
          w: 2,
          h: 2,
          x: signX + 6 + k * 8.15,
          y,
          swap: [36, lit ? 32 : 26],
          lift: lit ? 0 : -3,
          unlit: true,
        });
    }

    // You, waiting with your ticket.
    if (this.you.look !== this.look) {
      this.you = new Actor(this.look);
      this.you.feel("happy", 1.2, "cheer");
    }
    this.wave -= seconds;
    if (this.wave < 0) {
      this.wave = 9 + Math.random() * 8;
      this.riders[Math.floor(Math.random() * this.riders.length)]?.actor.feel(
        "happy",
        1.8,
        "cheer",
        "hand",
      );
    }
    this.you.pose = "stand";
    this.you.x = 52;
    this.you.y = H - 40;
    this.you.at.set(-0.4, 0.5, 0.85);
    this.you.lift = 0.5;
    this.you.watching = this.busy ? W / 2 : null;
    this.you.update(seconds);
    this.you.draw(front, front, sheets.critters, sheets.bits, journey.clock, 0);
    stage.dim +=
      ((this.busy ? 1 : 0) - stage.dim) * (1 - Math.exp(-seconds * 8));
    theatre.pin("you", 52, H - 40);
  }
}
