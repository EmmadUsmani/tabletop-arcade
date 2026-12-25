import type { Emote, RoomSnapshot } from "@tabletop-arcade/shared";
import { Vector3 } from "three";
import { sound } from "../sound";
import { Actor } from "../stage/Cast";
import type { LampRig } from "../stage/Stage";
import type { CarriageName } from "../world/ramps";
import type { GameScene, Pointer, Theatre } from "./Theatre";

/** Where a seat is in the picture: the neck of whoever sits there. */
export type Seat = { x: number; y: number; at: Vector3 };

/** What every carriage shares: the room, its passengers, the lamp and the ride. */
export abstract class CarriageScene<Room extends RoomSnapshot>
  implements GameScene
{
  abstract readonly name: string;
  protected abstract readonly carriage: CarriageName;
  protected abstract readonly rigs: LampRig[];
  readonly actors = new Map<string, Actor>();
  protected room: Room;
  protected readonly swung = new Vector3();
  private readonly listeners = new Set<() => void>();
  private version = 0;
  private wasPlaying = false;

  constructor(
    protected readonly theatre: Theatre,
    room: Room,
    protected playerId: string,
  ) {
    this.room = room;
  }

  enter() {
    const { theatre } = this;
    theatre.dress(this.carriage);
    theatre.sparks.clear();
    const moving = this.room.status === "playing";
    this.wasPlaying = moving;
    theatre.journey.board(this.carriage, this.progress(), moving);
    this.frame();
    theatre.stage.setLamps(this.rigs);
    this.furnish();
    this.seat();
  }

  leave() {
    const { scene } = this.theatre.stage;
    for (const child of [...scene.children])
      if (!("isLight" in child) && child.type !== "Object3D")
        scene.remove(child);
    this.theatre.sparks.clear();
  }

  /** Points the cameras and sizes the box around them. */
  protected abstract frame(): void;
  protected abstract furnish(): void;
  /** The seat for a player, in the order the room lists them. */
  protected abstract seatFor(index: number, count: number): Seat | null;
  /** How far through the journey this game is, from 0 to 1. */
  protected abstract progress(): number;
  protected abstract play(seconds: number, now: number): void;
  pointer?(event: Pointer): void;
  key?(event: KeyboardEvent): void;

  setRoom(room: Room, playerId: string) {
    this.room = room;
    this.playerId = playerId;
    const playing = room.status === "playing";
    const { journey } = this.theatre;
    if (playing && !this.wasPlaying) {
      sound.whistle(true);
      journey.target = 95;
      const { width, height } = this.theatre.stage.world;
      this.theatre.sparks.steam(width * 0.2, height * 0.4, 9, 160, 26, 1.8);
      this.theatre.sparks.steam(width * 0.8, height * 0.4, 9, 160, 26, 1.8);
    }
    if (!playing && this.wasPlaying) journey.target = 0;
    this.wasPlaying = playing;
    this.seat();
    this.changed();
  }

  protected others() {
    return this.room.players.filter(({ id }) => id !== this.playerId);
  }

  protected seat() {
    const here = new Set<string>();
    const others = this.others();
    for (const player of others) {
      here.add(player.id);
      const actor = this.actors.get(player.id);
      if (!actor || actor.look !== player.look) {
        const arrival = new Actor(player.look);
        arrival.present = 0;
        this.actors.set(player.id, arrival);
        arrival.feel("happy", 1.6, "cheer", "hand");
      }
    }
    for (const id of this.actors.keys())
      if (!here.has(id) && id !== "dealer") this.actors.delete(id);
  }

  emote(playerId: string, emote: Emote) {
    this.actors.get(playerId)?.emote(emote);
    if (playerId === this.playerId) {
      const { width, height } = this.theatre.stage.world;
      const bit = {
        wave: "hand",
        cheer: "star",
        groan: "sweat",
        ponder: "dots",
      }[emote] as "star";
      for (let k = 0; k < 5; k++)
        this.theatre.sparks.add({
          bit,
          x: width / 2 + (k - 2) * 16,
          y: height - 34,
          vy: -46 - k * 4,
          vx: (k - 2) * 7,
          drag: 1,
          life: 1.2,
        });
      for (const actor of this.actors.values()) actor.watching = width / 2;
    }
    const notes: Record<Emote, [number, number][]> = {
      wave: [
        [659, 0.05],
        [784, 0.07],
      ],
      cheer: [
        [659, 0.05],
        [784, 0.05],
        [1047, 0.1],
      ],
      groan: [
        [330, 0.09],
        [262, 0.14],
      ],
      ponder: [
        [440, 0.05],
        [0, 0.05],
        [440, 0.05],
      ],
    };
    sound.chip(notes[emote], 0.045);
  }

  /** Where the pixel people look and sit, once a frame. */
  protected placeActors(seconds: number) {
    const others = this.others();
    for (const [index, player] of others.entries()) {
      const actor = this.actors.get(player.id);
      const seat = this.seatFor(index, others.length);
      if (!actor) continue;
      if (!seat) {
        actor.present = 0;
        this.theatre.pin(`seat:${player.id}`, 0, 0, false);
        continue;
      }
      actor.present = Math.min(1, actor.present + seconds * 2.4);
      if (player.kind === "human" && !player.connected) actor.present = 0.45;
      actor.x = seat.x;
      actor.y = seat.y;
      actor.at.copy(seat.at);
    }
  }

  update(seconds: number, now: number) {
    const { stage, journey } = this.theatre;
    journey.progress = this.progress();
    this.frame();
    const main = this.rigs[0];
    if (main) {
      journey.swing(main.at, this.swung);
      stage.lamps[0].position.copy(this.swung);
      stage.world.lampAt.copy(this.swung);
    }
    this.placeActors(seconds);
    this.play(seconds, now);
    if (this.theatre.shake > 0) {
      const s = this.theatre.shake;
      stage.view.shiftX += Math.round((Math.random() - 0.5) * 5 * s);
      stage.view.shiftY += Math.round((Math.random() - 0.5) * 4 * s);
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () => this.version;
  protected changed() {
    this.version++;
    for (const listener of this.listeners) listener();
  }
}
