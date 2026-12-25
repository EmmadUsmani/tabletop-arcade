import {
  type BlackjackRoomSnapshot,
  type BlackjackView,
  blackjackMotionRate,
  type ChipValue,
  chipPieces,
  chipStaggerMs,
  openingCardFlightMs,
  openingCardStaggerMs,
  type TableStep,
  tableOnArrival,
  tableSteps,
  transferPieces,
  wagerPieces,
} from "@tabletop-arcade/shared";
import { Euler, Matrix4, Mesh, Quaternion, RingGeometry, Vector3 } from "three";
import { blackjackSounds } from "../blackjackSounds";
import type { BlackjackUpdates } from "../blackjackUpdates";
import { sound } from "../sound";
import { Actor } from "../stage/Cast";
import { lacquer } from "../stage/materials";
import type { LampRig } from "../stage/Stage";
import { buildShoe, cloth } from "../table/blackjackTable";
import { backCell, cardCell } from "../table/cards";
import { chipThickness } from "../table/chips";
import {
  bankSpot,
  betSpot,
  type CardPose,
  cardLayout,
  dealerHand,
  discards,
  farSeat,
  handSpot,
  type Place,
  type Seating,
  type Spot,
  seating,
  seatSpot,
  shoe,
  sourceKey,
  tray,
  yourBet,
} from "./blackjackLayout";
import { CarriageScene, type Seat } from "./CarriageScene";
import type { Props } from "./Theatre";

const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const settle = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : 1 - (1 - t) ** 3);
const chipScale = 1.12;
export const tokens = [1, 5, 25, 100] as const;
const tokenAt = (index: number) =>
  new Vector3(-0.27 + index * 0.16, 0.0008, 0.43);
const tokenScale = 1.5;

const matrix = new Matrix4();
const place = new Vector3();
const turn = new Quaternion();
const flipTurn = new Quaternion();
const angles = new Euler();
const size = new Vector3();
const forward = new Vector3(0, 0, 1);

/** Your own bank is broken into small change, so there is always a stack to look at. */
function loose(amount: number): ChipValue[] {
  const ones = Math.min(amount, 5 + (amount % 5));
  const fives = Math.min(amount - ones, 25 + ((amount - ones) % 25));
  return [
    ...chipPieces(amount - ones - fives),
    ...Array<ChipValue>(fives / 5).fill(5),
    ...Array<ChipValue>(ones).fill(1),
  ];
}

export type Presentation = { view: BlackjackView | null; step?: TableStep };

export class BlackjackScene extends CarriageScene<BlackjackRoomSnapshot> {
  readonly name = "blackjack";
  protected readonly carriage = "card" as const;
  protected readonly rigs: LampRig[] = [
    {
      at: new Vector3(0, 1.22, 0.02),
      color: "#ffdcb2",
      intensity: 10.5,
      angle: 0.86,
      penumbra: 1,
      softness: 10,
    },
  ];
  presentation: Presentation = { view: null };
  /** Chips you have put down but not yet pushed forward. */
  pending = 0;
  private pendingShown: { value: ChipValue; at: number }[] = [];
  private props?: Props["card"];
  private readonly rings: Mesh[] = [];
  private updates?: BlackjackUpdates;
  private unsubscribe?: () => void;
  private source?: BlackjackView;
  private readonly queue: TableStep[] = [];
  private elapsed = 0;
  private cues: ReturnType<typeof blackjackSounds> = [];
  private readonly reduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  private readonly dealer = new Actor("badger");
  private lean = 0;
  private readonly hovering = { card: 0 };

  protected progress() {
    const { room } = this;
    const view = this.presentation.view ?? room.blackjack;
    if (!view) return 0;
    if (room.status === "finished") return 1;
    return (
      (view.round -
        1 +
        (view.phase === "results" || view.phase === "round_over" ? 0.6 : 0)) /
      Math.max(1, room.hands - 0.4)
    );
  }

  protected frame() {
    const { stage } = this.theatre;
    const others = this.others().length;
    const wide = others > 4;
    const camera = stage.camera;
    const { width, height } = stage.world;
    // Narrow windows step back until the table fits.
    const fit = Math.max(1, 1.5 / (width / height));
    camera.fov = 30;
    // Lean in a little when it is your turn.
    const lean = this.lean;
    camera.position.set(
      0,
      (1.16 + (wide ? 0.05 : 0)) * fit - lean * 0.05,
      (2.4 + (wide ? 0.14 : 0)) * fit - lean * 0.12,
    );
    camera.lookAt(0, 0.06 + lean * 0.004, -0.2 + lean * 0.025);
    camera.updateProjectionMatrix();
    const { world } = stage;
    world.boxMin.set(-6, -0.8, -1.9);
    world.boxMax.set(6, 1.6, 1.9);
    world.wallScale = 120;
    world.wallTopY = 1.52;
    world.tableBox.set(1.6, 0.85, 0, 0);
    stage.exposure = 1.04;
    stage.sunStrength = 4.4;
    stage.environmentStrength = 0.72;
    const rail = this.railY(0);
    stage.view = {
      deep: false,
      eye: camera.position,
      yaw: 0,
      pitch: 0,
      focal: height / 2 / Math.tan((15 * Math.PI) / 180),
      wallCenter: 88,
      wallTop: rail - 146,
      land: rail + 12,
      shiftX: 0,
      shiftY: -Math.round(lean * 3),
    };
  }

  private railY(x: number) {
    // The far edge of the padded rail, which bends away at the ends.
    const straight = cloth.width / 2 - cloth.radius;
    const over = Math.max(0, Math.abs(x) - straight);
    const r = cloth.radius + 0.2;
    const z = -(
      cloth.depth / 2 -
      cloth.radius +
      Math.sqrt(Math.max(0, r * r - over * over))
    );
    return this.theatre.stage.project(place.set(x, 0.05, z)).y;
  }

  protected furnish() {
    void this.theatre.prop("card").then((props) => {
      if (this.theatre.scene !== this) return;
      this.props = props;
      props.table.position.x = 0;
      props.contact.mesh.visible = true;
      this.theatre.add(
        props.table,
        props.cards.mesh,
        props.chips.group,
        props.contact.mesh,
        buildShoe(),
      );
      const gilt = lacquer({
        color: "#c79b52",
        roughness: 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const ring = new RingGeometry(0.046, 0.0495, 48).rotateX(-Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const mesh = new Mesh(ring, gilt);
        mesh.receiveShadow = true;
        this.rings.push(mesh);
        this.theatre.add(mesh);
      }
    });
  }

  protected seatFor(index: number, count: number): Seat {
    const view = this.presentation.view ?? this.room.blackjack;
    const id = this.others()[index]?.id ?? "";
    let spot = farSeat(this.turnOrder(index), count);
    if (view) {
      const player = view.players.findIndex((p) => p.id === id);
      if (player >= 0) spot = seatSpot(player, seating(view, this.playerId));
    }
    return this.behind(spot.x);
  }

  /** Before the first deal the room order already is the turn order. */
  private turnOrder(index: number) {
    const players = this.room.players;
    const me = players.findIndex(({ id }) => id === this.playerId);
    const others = players.length - 1;
    return others === 0 ? 0 : (index - me + others) % others;
  }

  private behind(x: number): Seat {
    const { stage } = this.theatre;
    const column = stage.project(place.set(x, 0, -0.3)).x;
    const edge = this.railY(x * 1.08);
    return {
      x: column,
      y: Math.round(edge) - 34,
      at: new Vector3(x * 1.1, 0.42, -1.02),
    };
  }

  /** An empty chair, for the invitation that floats over it. */
  emptySeat(index: number, count: number) {
    return this.behind(farSeat(index, count).x);
  }

  setUpdates(updates: BlackjackUpdates | null) {
    if (updates === this.updates || (!updates && !this.updates)) return;
    this.unsubscribe?.();
    this.updates = updates ?? undefined;
    this.queue.length = 0;
    this.presentation = { view: null };
    this.source = undefined;
    if (!updates) {
      this.changed();
      return;
    }
    this.source = updates.current;
    this.presentation = { view: tableOnArrival(updates.current) };
    this.unsubscribe = updates.subscribe((next) => this.receive(next));
    this.changed();
  }

  leave() {
    this.unsubscribe?.();
    super.leave();
  }

  private receive(next: BlackjackView) {
    const previous = this.source;
    if (!previous) return;
    this.source = next;
    if (next.change?.type === "reset") {
      this.queue.length = 0;
      this.presentation = { view: this.presentation.view };
    }
    const steps = tableSteps(previous, next);
    if (this.reduced.matches) {
      for (const clip of new Set(
        steps.flatMap(blackjackSounds).map((cue) => cue.clip),
      ))
        sound.play(clip);
      for (const step of steps) this.react(step);
      this.presentation = { view: tableOnArrival(next) };
      this.changed();
      return;
    }
    this.queue.push(...steps);
    if (!this.presentation.step) this.advance();
  }

  private advance() {
    const step = this.queue.shift();
    const finishedNow =
      !step &&
      this.source?.phase === "finished" &&
      this.presentation.view?.phase !== "finished";
    this.presentation = step
      ? { view: step.after, step }
      : { view: this.source ? tableOnArrival(this.source) : null };
    this.elapsed = 0;
    this.cues = step ? blackjackSounds(step) : [];
    if (step) this.react(step);
    if (finishedNow) this.arrive();
    this.changed();
  }

  /** The last stop. */
  private arrive() {
    const { journey, stage, sparks } = this.theatre;
    journey.target = 0;
    const standings = this.source?.standings ?? [];
    const winner = standings.find(({ place }) => place === 1)?.playerId;
    for (const [id, actor] of this.actors) {
      const won = standings.some(
        (row) => row.playerId === id && row.place === 1,
      );
      actor.feel(
        won ? "happy" : "calm",
        won ? 9 : 4,
        won ? "cheer" : undefined,
        won ? "star" : undefined,
      );
    }
    sparks.confetti(stage.world.width, 130);
    if (winner === this.playerId) sound.fanfare();
    else sound.play("game-over");
    window.setTimeout(() => sound.whistle(), 900);
  }

  /** The passengers follow the game as it happens on the table. */
  private react(step: TableStep) {
    const actorOf = (id: string) => this.actors.get(id);
    const { stage, sparks } = this.theatre;
    for (const { hand } of step.cues) {
      if (hand === "dealer") {
        if (step.kind === "bust") {
          this.dealer.feel("sad", 2.2, "think", "sweat");
          for (const actor of this.actors.values()) actor.feel("happy", 1.6);
        }
        if (step.kind === "blackjack")
          this.dealer.feel("happy", 2, undefined, "bang");
        continue;
      }
      const actor = actorOf(hand.playerId);
      const seats = seating(step.after, this.playerId);
      const index = step.after.players.findIndex(
        ({ id }) => id === hand.playerId,
      );
      const spot = handSpot(
        index,
        hand.handIndex,
        step.after.players[index]?.hands.length ?? 1,
        seats,
      );
      const at = stage.project(place.set(spot.x, 0.03, spot.z));
      if (step.kind === "bust") actor?.feel("sad", 2.2, undefined, "sweat");
      if (step.kind === "blackjack") {
        actor?.feel("happy", 2.8, "cheer", "star");
        sparks.burst(at.x, at.y, 18, 90, ["star", "spark", "dot"], 0.8, 90);
      }
      if (step.kind === "payout") {
        actor?.feel("happy", 1.8, Math.random() < 0.5 ? "cheer" : undefined);
        sparks.burst(at.x, at.y, 8, 60, ["spark", "dot"], 0.5, 60);
      }
      if (step.kind === "collect") actor?.feel("sad", 1.6);
      if (step.kind === "double") actor?.feel("calm", 1.4, undefined, "bang");
    }
  }

  // Betting -------------------------------------------------------------

  get canBet() {
    const view = this.room.blackjack;
    return (
      !this.room.debugAutoplay &&
      view?.phase === "betting" &&
      view.players.find(({ id }) => id === this.playerId)?.hands.length === 0 &&
      // Other people's chips can be in the air while you choose yours.
      (!this.presentation.step || this.presentation.step.kind === "bet")
    );
  }

  addToken(value: number) {
    const next = Math.min(100, this.pending + value);
    if (next === this.pending) {
      sound.refuse();
      return;
    }
    this.setPending(next, value as ChipValue);
    sound.play("bet", 0.9, 0.95 + Math.random() * 0.1);
  }

  setPending(amount: number, thrown?: ChipValue) {
    this.pending = Math.max(0, Math.min(100, amount));
    const now = performance.now();
    const pieces = [...chipPieces(this.pending)];
    this.pendingShown = pieces.map((value, index) => ({
      value,
      at: thrown && index === pieces.length - 1 ? now : 0,
    }));
    this.changed();
  }

  // Drawing -------------------------------------------------------------

  private putCard(cell: number, at: Place, flip = 0, roll = 0) {
    turn.setFromEuler(angles.set(0, at.turn, roll));
    flipTurn.setFromAxisAngle(forward, flip);
    turn.multiply(flipTurn);
    this.props?.cards.add(
      cell,
      matrix.compose(
        place.set(at.x, at.y, at.z),
        turn,
        size.setScalar(at.scale),
      ),
    );
  }

  private putChip(
    value: ChipValue,
    x: number,
    y: number,
    z: number,
    spin: number,
    tip = 0,
    scale = chipScale,
  ) {
    turn.setFromEuler(angles.set(tip, spin, tip * 0.6));
    this.props?.chips.add(
      value,
      matrix.compose(place.set(x, y, z), turn, size.setScalar(scale)),
    );
  }

  private stack(values: readonly ChipValue[], at: Spot, columns = 1) {
    const per = Math.ceil(values.length / columns);
    for (const [index, value] of values.entries()) {
      const column = Math.floor(index / per);
      const level = index % per;
      const x = at.x + (column - (columns - 1) / 2) * 0.076;
      this.putChip(
        value,
        x + Math.sin(index * 7.1) * 0.0012,
        level * chipThickness * chipScale,
        at.z + Math.cos(index * 5.3) * 0.0012,
        index * 2.13,
      );
    }
    if (values.length)
      this.props?.contact.add(at.x, at.z, 0.12 + (columns - 1) * 0.08, 0.12);
  }

  /** Your own chips are sorted by colour; everyone else keeps one pile. */
  private bank(amount: number, at: Spot, mine: boolean) {
    if (amount <= 0) return;
    const values = chipPieces(amount);
    if (!mine) {
      this.stack(values, at, values.length > 11 ? 2 : 1);
      return;
    }
    const piles = new Map<ChipValue, ChipValue[]>();
    for (const value of loose(amount))
      piles.set(value, [...(piles.get(value) ?? []), value]);
    let column = 0;
    for (const pile of piles.values())
      this.stack(pile, { ...at, x: at.x + column++ * 0.083 });
  }

  protected play(seconds: number, now: number) {
    const { props, theatre, presentation } = this;
    const { stage } = theatre;
    const { step } = presentation;
    if (step) {
      this.elapsed = Math.min(
        step.duration,
        this.elapsed +
          seconds * 1000 * blackjackMotionRate(step.after.fastMotion),
      );
      while (this.cues[0] && this.cues[0].at <= this.elapsed)
        sound.play((this.cues.shift() as (typeof this.cues)[number]).clip);
      if (this.elapsed >= step.duration) this.advance();
    }
    const view = this.presentation.view;
    const mineTurn =
      view?.turn?.playerId === this.playerId &&
      (view.turn.actions.length ?? 0) > 0;
    this.lean +=
      ((mineTurn ? 1 : 0) - this.lean) * (1 - Math.exp(-seconds * 3));

    // The dealer, and who everyone is watching.
    const centre = stage.world.width / 2;
    this.dealer.x = centre;
    this.dealer.y = Math.round(this.railY(0)) - 42;
    this.dealer.at.set(0, 0.5, -1.05);
    const active = view?.turn?.playerId ?? view?.bettingPlayerId ?? null;
    const watched =
      active === this.playerId || !active
        ? null
        : (this.actors.get(active)?.x ?? null);
    this.dealer.watching = watched;
    for (const [id, actor] of this.actors) {
      const theirs = id === active;
      actor.thinking = theirs;
      actor.watching = theirs
        ? centre + (centre - actor.x) * 0.2
        : active === this.playerId
          ? centre
          : (watched ?? centre);
      actor.lift = active && !theirs ? -0.12 : 0.1;
    }
    theatre.drawCast([this.dealer, ...this.actors.values()], seconds);
    const world = stage.world;
    world.overlays.push({
      sheet: theatre.sheets.lamps,
      u: 0,
      v: 0,
      w: 150,
      h: 84,
      x: Math.round(centre - 75 + theatre.journey.sway * 260),
      y: Math.round(this.railY(0)) - 170,
      at: new Vector3(0, 1.35, 0.5),
    });

    if (!props) return;
    props.cards.begin();
    props.chips.begin();
    props.contact.begin();
    this.drawTable(view, now);
    props.cards.end();
    props.chips.end();
    props.contact.end();
    this.placePins(view);
  }

  private drawTable(view: BlackjackView | null, now: number) {
    const step = this.presentation.step;
    const count = this.others().length;
    const seats: Seating = view
      ? seating(view, this.playerId)
      : { me: 0, count: count + 1 };
    for (const [index, ring] of this.rings.entries()) {
      ring.visible = index < count;
      if (index >= count) continue;
      const player = view ? (seats.me + 1 + index) % seats.count : index + 1;
      const spot = betSpot(player, 0, 1, seats);
      ring.position.set(spot.x, 0.0006, spot.z);
    }
    // The shoe always shows its next card. The discards pile up beside it.
    this.putCard(backCell, { ...shoe, y: 0.03 });
    const thrown =
      step?.kind === "discard"
        ? step.before.discardedCards
        : (view?.discardedCards ?? 0);
    for (let i = 0; i < Math.min(46, Math.ceil(thrown / 3)); i++)
      this.putCard(
        i % 7,
        {
          ...discards,
          x: discards.x + Math.sin(i * 2.4) * 0.003,
          y: 0.002 + i * 0.0026,
          z: discards.z + Math.cos(i * 1.9) * 0.003,
          turn: discards.turn + Math.sin(i * 1.3) * 0.05,
        },
        Math.PI,
      );
    if (thrown) this.props?.contact.add(discards.x, discards.z, 0.2);
    // The house keeps its bank in a row by the dealer.
    for (const [index, value] of ([100, 25, 25, 5, 5, 1] as const).entries())
      for (let k = 0; k < 7; k++) {
        turn.setFromEuler(angles.set(Math.PI / 2, 0, 0));
        this.putChip(
          value,
          tray.x - 0.19 + index * 0.076,
          k * chipThickness * chipScale,
          tray.z,
          k * 1.7 + index,
        );
      }
    this.props?.contact.add(tray.x, tray.z, 0.56, 0.13);

    // Loose chips on the rail, to bet with.
    if (this.canBet)
      for (const [index, value] of tokens.entries()) {
        const at = tokenAt(index);
        const bob = this.hovering.card === index + 1 ? 0.006 : 0;
        const rise = chipThickness * tokenScale;
        for (let k = 0; k < 3; k++)
          this.putChip(
            value,
            at.x + (k === 1 ? 0.002 : 0),
            at.y + k * rise + (k === 2 ? bob : 0),
            at.z,
            k === 2 ? 0 : 1.3 * k + index + 0.5,
            0,
            tokenScale,
          );
        this.props?.contact.add(at.x, at.z, 0.16);
      }

    if (!view) return;
    const before = step?.before;
    const moving = new Map<string, number>();
    for (const [player, { id, chips, hands }] of view.players.entries()) {
      const mine = player === seats.me;
      const earlier = before?.players.find((other) => other.id === id);
      // While chips are in the air, neither end counts them twice.
      const held = Math.min(chips, earlier?.chips ?? chips);
      this.bank(
        held - (mine && this.canBet ? this.pending : 0),
        bankSpot(player, seats),
        mine,
      );
      if (
        view.phase === "clearing" ||
        view.phase === "round_over" ||
        view.phase === "finished"
      )
        continue;
      for (const [handIndex, hand] of hands.entries()) {
        const key = `${id}:${handIndex}`;
        const transfer = step?.transfers.find(
          (move) =>
            move.hand.playerId === id &&
            move.hand.handIndex === handIndex &&
            (move.to === "wager" || move.from === "wager"),
        );
        const settled = hand.outcome && !transfer;
        const swoop = mine && step?.kind === "bet";
        const shown = settled
          ? 0
          : transfer && !swoop
            ? transfer.to === "wager"
              ? hand.bet - transfer.amount
              : 0
            : hand.bet;
        moving.set(key, shown);
        if (!shown) continue;
        const spot = betSpot(player, handIndex, hands.length, seats);
        const doubled = hand.doubled && shown === hand.bet;
        this.stack(wagerPieces(shown, doubled), spot, doubled ? 2 : 1);
      }
    }
    if (this.canBet && this.pending)
      for (const [index, { value, at }] of this.pendingShown.entries()) {
        const t = at ? settle((now - at) / 260) : 1;
        const from = tokenAt(tokens.indexOf(value as (typeof tokens)[number]));
        const y = index * chipThickness * chipScale;
        this.putChip(
          value,
          from.x + (yourBet.x + Math.sin(index * 7.1) * 0.0014 - from.x) * t,
          y * t + from.y * (1 - t) + Math.sin(t * Math.PI) * 0.09,
          from.z + (yourBet.z - from.z) * t,
          index * 2.13 + (1 - t) * 5,
          (1 - t) * 0.5,
        );
      }
    if (this.canBet && this.pending)
      this.props?.contact.add(yourBet.x, yourBet.z, 0.12);

    if (step) this.drawTransfers(step, seats);
    this.drawCards(view, step);
  }

  private drawTransfers(step: TableStep, seats: Seating) {
    for (const move of step.transfers) {
      const player = step.after.players.findIndex(
        ({ id }) => id === move.hand.playerId,
      );
      if (player < 0) continue;
      const mine = player === seats.me;
      if (mine && step.kind === "bet") continue;
      const hands = step.after.players[player]?.hands.length ?? 1;
      const spotOf = (where: typeof move.from) =>
        where === "tray"
          ? tray
          : where === "stack"
            ? bankSpot(player, seats)
            : betSpot(player, move.hand.handIndex, hands, seats);
      const from = spotOf(move.from);
      const to = spotOf(move.to);
      const values = transferPieces(move, step.before);
      const flight =
        step.duration - Math.max(0, values.length - 1) * chipStaggerMs;
      for (const [index, value] of values.entries()) {
        const t = ease((this.elapsed - index * chipStaggerMs) / flight);
        const level = index * chipThickness * chipScale;
        this.putChip(
          value,
          from.x + (to.x - from.x) * t,
          (move.from === "wager"
            ? (values.length - 1 - index) * chipThickness * chipScale * (1 - t)
            : 0) +
            level * t +
            Math.sin(t * Math.PI) * 0.045,
          from.z + (to.z - from.z) * t,
          index * 2.13 + t * 3,
          Math.sin(t * Math.PI) * 0.25,
        );
      }
    }
  }

  private drawCards(view: BlackjackView, step?: TableStep) {
    const earlier = new Map(
      step
        ? cardLayout(step.before, this.playerId).map((card) => [card.key, card])
        : [],
    );
    const discarding = step?.kind === "discard";
    let cards: CardPose[] = [];
    if (discarding) cards = [...earlier.values()];
    else if (
      view.phase !== "round_over" &&
      view.phase !== "clearing" &&
      view.phase !== "finished"
    )
      cards = cardLayout(view, this.playerId);
    if (step?.kind === "deal") cards.sort((a, b) => a.index - b.index);
    for (const [order, pose] of cards.entries()) {
      const cell = pose.card ? cardCell(pose.card) : backCell;
      if (!step) {
        const live = this.isLive(view, pose);
        this.putCard(
          cell,
          live
            ? {
                ...pose,
                y:
                  pose.y +
                  0.004 +
                  Math.sin(this.theatre.journey.clock * 2.4) * 0.0014,
              }
            : pose,
        );
        // Each card shades the cloth, or the card it lies on.
        this.props?.contact.add(
          pose.x - (pose.index ? 0.006 : 0),
          pose.z,
          (pose.index ? 0.145 : 0.15) * pose.scale,
          0.19 * pose.scale,
          pose.turn,
          pose.index ? pose.y - 0.0004 : 0.0008,
        );
        continue;
      }
      if (discarding) {
        const flight = 380;
        const delay =
          (order * (step.duration - flight)) / Math.max(1, cards.length - 1);
        const t = ease((this.elapsed - delay) / flight);
        if (t >= 1) continue;
        this.putCard(
          cell,
          mix(pose, { ...discards, y: 0.05 }, t, 0.06),
          pose.card ? Math.PI * t : 0,
        );
        continue;
      }
      const source = earlier.get(sourceKey(pose, step));
      if (source) {
        const t = settle(this.elapsed / Math.min(step.duration, 380));
        const revealed = source.card === null && pose.card;
        this.putCard(
          cell,
          mix(source, pose, t, revealed ? 0.075 : 0),
          revealed ? Math.PI * (1 - ease(this.elapsed / step.duration)) : 0,
        );
        continue;
      }
      // Out of the shoe: slide, fly, turn over, land.
      const delay = step.kind === "deal" ? order * openingCardStaggerMs : 0;
      const flight = step.kind === "deal" ? openingCardFlightMs : step.duration;
      const t = (this.elapsed - delay) / flight;
      if (t <= 0) continue;
      const along = settle(t);
      const over = pose.card ? Math.PI * (1 - ease((t - 0.25) / 0.6)) : 0;
      this.putCard(
        cell,
        mix(shoe, { ...pose, turn: pose.turn }, along, 0.09, 1.6 * (1 - along)),
        over,
        (1 - along) * 0.25,
      );
    }
  }

  private isLive(view: BlackjackView, pose: CardPose) {
    return (
      pose.hand !== "dealer" &&
      pose.hand.playerId === this.playerId &&
      view.turn?.playerId === this.playerId &&
      view.turn.handIndex === pose.hand.handIndex &&
      view.turn.actions.length > 0
    );
  }

  hover(token: number) {
    this.hovering.card = token;
  }

  /** Hands the interface its places in the picture. */
  private placePins(view: BlackjackView | null) {
    const { theatre } = this;
    const { stage } = theatre;
    const at = (x: number, y: number, z: number) =>
      stage.project(place.set(x, y, z));
    for (const [index, value] of tokens.entries()) {
      const p = tokenAt(index);
      const q = at(p.x, p.y + 0.024, p.z);
      theatre.pin(`token:${value}`, q.x, q.y, this.canBet);
    }
    const bet = at(yourBet.x, 0, yourBet.z);
    theatre.pin("bet", bet.x, bet.y);
    const seats = view ? seating(view, this.playerId) : undefined;
    const others = this.others();
    for (const [index, player] of others.entries()) {
      const seat = this.seatFor(index, others.length);
      theatre.pin(`seat:${player.id}`, seat.x, seat.y + 34);
    }
    if (others.length < 6) {
      const seat = this.emptySeat(others.length, others.length + 1);
      theatre.pin("empty", seat.x, seat.y + 8, this.room.status === "waiting");
    }
    const shown = view?.dealer.length ?? 0;
    const d = at(dealerHand.x - 0.054 * shown, 0, dealerHand.z);
    theatre.pin("dealer", d.x - 12, d.y);
    const mine = at(0, 0, 0.51);
    theatre.pin("mine", mine.x, mine.y);
    if (!view || !seats) return;
    for (const [player, { id, hands }] of view.players.entries())
      for (const index of hands.keys()) {
        const spot = handSpot(player, index, hands.length, seats);
        const own = player === seats.me;
        // Yours sits beside the cards, everyone else's just behind them.
        // Split hands stand too close for that, so theirs go underneath.
        const beside = own && hands.length === 1;
        const wide = beside
          ? Math.min(
              0.2,
              0.045 * (view.players[player]?.hands[index]?.cards.length ?? 1),
            ) + 0.075
          : 0;
        const q = at(
          spot.x - wide,
          0.004,
          beside ? spot.z - 0.07 : own ? spot.z + 0.13 : spot.z - 0.098,
        );
        theatre.pin(
          `hand:${id}:${index}`,
          q.x - (beside ? 12 : 0),
          q.y - (own ? 0 : 3),
        );
      }
  }
}

function mix(from: Place, to: Place, t: number, arc: number, spin = 0): Place {
  return {
    x: from.x + (to.x - from.x) * t,
    y:
      from.y +
      (to.y - from.y) * t +
      Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) * arc,
    z: from.z + (to.z - from.z) * t,
    turn: from.turn + (to.turn - from.turn) * t + spin,
    scale: from.scale + (to.scale - from.scale) * t,
  };
}
