import type { Passenger, RoomGame } from "@tabletop-arcade/shared";
import type { Group, Mesh, Object3D } from "three";
import { type Vector2, Vector3 } from "three";
import { sound } from "../sound";
import { Actor, type Look } from "../stage/Cast";
import { Journey } from "../stage/Journey";
import { Sparks } from "../stage/Sparks";
import { Stage } from "../stage/Stage";
import type { CardLayer } from "../table/cards";
import type { ChipLayer } from "../table/chips";
import type { ContactLayer } from "../table/contact";
import { type Country, loadCountry, loadSheet, type Sheet } from "../world/art";
import type { CarriageName } from "../world/ramps";

export type Pointer = {
  kind: "move" | "down" | "up" | "cancel" | "wheel";
  /** CSS pixels from the top left. */
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** -1 to 1, for ray casting. */
  ndc: Vector2;
  button: number;
  buttons: number;
  /** The pointer is over the table rather than a control. */
  onTable: boolean;
};

export interface GameScene {
  readonly name: string;
  enter(): void;
  leave(): void;
  update(seconds: number, now: number): void;
  pointer?(event: Pointer): void;
  key?(event: KeyboardEvent): void;
}

export const carriageOf: Record<RoomGame, CarriageName> = {
  blackjack: "card",
  pool: "billiard",
  air_hockey: "hockey",
};
const countryOf: Record<CarriageName, string> = {
  card: "downs",
  billiard: "highlands",
  hockey: "riviera",
};

export type Sheets = Record<
  | "critters"
  | "bits"
  | "lamps"
  | "floors"
  | "numerals"
  | "shells"
  | "engine"
  | "platform"
  | "wall-card"
  | "wall-billiard"
  | "wall-hockey"
  | "end-hockey",
  Sheet
>;

export type Props = {
  card: {
    table: Group;
    cards: CardLayer;
    chips: ChipLayer;
    contact: ContactLayer;
  };
  billiard: { table: Group; balls: Mesh[]; cue: Group; contact: ContactLayer };
  hockey: {
    table: Group;
    goalLights: Mesh[];
    puck: Mesh;
    mallets: [Group, Group];
    contact: ContactLayer;
  };
};

/** Runs the one canvas the whole app draws on, from the platform to every table. */
export class Theatre {
  readonly stage: Stage;
  readonly journey = new Journey();
  readonly sparks = new Sparks();
  readonly pins = new Map<string, HTMLElement>();
  sheets!: Sheets;
  countries!: Record<CarriageName, Country>;
  scene?: GameScene;
  /** CSS pixels per art pixel. */
  pixel = 3;
  ready = false;
  /** Average frame time in milliseconds, for the quality control. */
  frameMs = 16;
  shake = 0;
  private readonly props: Partial<Props> = {};
  private next?: { make: () => GameScene; at: number; swapped: boolean };
  private last = 0;
  private running = 0;
  private slow = 0;
  private steady = 0;
  private recoveries = 0;
  private readonly cleanup: (() => void)[] = [];

  constructor(readonly canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas);
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(canvas);
    this.cleanup.push(() => observer.disconnect());
    this.resize();
    this.journey.onJoint = () => sound.railJoint(this.journey.tunnel > 0);
  }

  async load() {
    const names = [
      "critters",
      "bits",
      "lamps",
      "floors",
      "numerals",
      "shells",
      "engine",
      "platform",
      "wall-card",
      "wall-billiard",
      "wall-hockey",
      "end-hockey",
    ] as const;
    const fonts = ["Limelight", "Bodoni"].map((font) =>
      document.fonts.load(`40px ${font}`),
    );
    const [sheets, countries] = await Promise.all([
      Promise.all(names.map(loadSheet)),
      Promise.all(
        (["card", "billiard", "hockey"] as const).map((car) =>
          loadCountry(countryOf[car]),
        ),
      ),
      ...fonts,
    ]);
    this.sheets = Object.fromEntries(
      names.map((name, i) => [name, sheets[i]]),
    ) as Sheets;
    this.countries = {
      card: countries[0] as Country,
      billiard: countries[1] as Country,
      hockey: countries[2] as Country,
    };
    this.ready = true;
  }

  /** Builds each set of real pieces once, then keeps it for every scene. */
  async prop<Name extends keyof Props>(name: Name): Promise<Props[Name]> {
    const existing = this.props[name];
    if (existing) return existing;
    const { buildProps } = await import("../table/props");
    const again = this.props[name];
    if (again) return again;
    const built = buildProps(name, this.sheets.critters);
    (this.props as Record<string, unknown>)[name] = built;
    return built as Props[Name];
  }

  dress(carriage: CarriageName) {
    this.stage.world.dress({
      wall: this.sheets[`wall-${carriage}`],
      end: carriage === "hockey" ? this.sheets["end-hockey"] : undefined,
      floor: this.sheets.floors,
      floorCell: carriage === "card" ? 0 : carriage === "billiard" ? 1 : 2,
      country: this.countries[carriage],
    });
  }

  /** Changes scene behind a wall of steam. */
  show(make: () => GameScene, instant = false) {
    if (instant || !this.scene) {
      this.swap(make);
      this.stage.wipe = 0;
      this.next = undefined;
      return;
    }
    this.next = { make, at: 0, swapped: false };
    const { width, height } = this.stage.world;
    for (let k = 0; k < 9; k++)
      this.sparks.steam((k / 8) * width, height + 6, 7, 70, 190, 1);
    sound.chuff(0.28);
  }

  private swap(make: () => GameScene) {
    this.scene?.leave();
    this.stage.dim = 0;
    this.scene = make();
    this.scene.enter();
    this.stage.refreshShadows();
  }

  resize() {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    this.stage.resize(
      clientWidth,
      clientHeight,
      Math.min(3, window.devicePixelRatio || 1),
    );
    this.pixel = this.stage.pixel / this.stage.ratio;
    document.documentElement.style.setProperty("--px", `${this.pixel}px`);
  }

  start() {
    this.last = performance.now();
    const frame = (now: number) => {
      this.running = requestAnimationFrame(frame);
      const seconds = Math.min(0.1, Math.max(0.0005, (now - this.last) / 1000));
      this.frameMs += (now - this.last - this.frameMs) * 0.05;
      this.last = now;
      if (this.scene) this.update(seconds, now);
    };
    this.running = requestAnimationFrame(frame);
  }

  private update(seconds: number, now: number) {
    const { stage, journey, sparks } = this;
    if (this.next) {
      this.next.at += seconds;
      const t = this.next.at;
      if (!this.next.swapped) {
        stage.wipe = Math.min(1, t / 0.42);
        if (t >= 0.46) {
          this.next.swapped = true;
          this.next.at = 0;
          this.swap(this.next.make);
        }
      } else {
        stage.wipe = Math.max(0, 1 - t / 0.55);
        if (t >= 0.55) this.next = undefined;
      }
    }
    // Give up some sharpness on the real half before giving up smoothness.
    // It comes back if things settle, but only so often, so it can't flicker.
    this.slow =
      this.frameMs > 24
        ? this.slow + seconds
        : Math.max(0, this.slow - seconds * 0.5);
    this.steady = this.frameMs < 17.5 ? this.steady + seconds : 0;
    if (this.slow > 3 && stage.quality > 0.75) {
      stage.setQuality(Math.max(0.74, stage.quality - 0.13));
      this.slow = 0;
      this.steady = 0;
    } else if (this.steady > 12 && stage.quality < 1 && this.recoveries < 3) {
      stage.setQuality(Math.min(1, stage.quality + 0.13));
      this.recoveries++;
      this.steady = 0;
    }
    journey.update(seconds);
    journey.apply(stage.world);
    sound.train(journey.speed / 95, journey.tunnel > 0);
    stage.world.sprites.length = 0;
    stage.world.overlays.length = 0;
    stage.view.shiftX = 0;
    stage.view.shiftY = 0;
    this.shake = Math.max(0, this.shake - seconds * 3);
    this.scene?.update(seconds, now);
    sparks.update(seconds);
    sparks.draw(stage.world.overlays, this.sheets.bits);
    stage.render(seconds);
  }

  /** Moves a piece of the interface to a spot in the picture, on the pixel grid. */
  pin(name: string, x: number, y: number, visible = true) {
    const element = this.pins.get(name);
    if (!element) return;
    const key = visible ? `${Math.round(x)},${Math.round(y)}` : "off";
    if (element.dataset.at === key) return;
    element.dataset.at = key;
    element.style.visibility = visible ? "" : "hidden";
    if (visible)
      element.style.transform = `translate(${Math.round(x) * this.pixel}px, ${Math.round(y) * this.pixel}px)`;
  }

  drawCast(actors: Iterable<Actor>, seconds: number) {
    const { world } = this.stage;
    for (const actor of actors) {
      actor.update(seconds);
      actor.draw(
        world.sprites,
        world.overlays,
        this.sheets.critters,
        this.sheets.bits,
        this.journey.clock,
        this.journey.sway,
      );
    }
  }

  add(...objects: Object3D[]) {
    this.stage.scene.add(...objects);
  }
  remove(...objects: Object3D[]) {
    this.stage.scene.remove(...objects);
  }

  dispose() {
    cancelAnimationFrame(this.running);
    this.scene?.leave();
    for (const stop of this.cleanup) stop();
    this.stage.dispose();
  }
}

export const castFor = (look: Passenger | "badger") => new Actor(look as Look);
export const spot = new Vector3();
