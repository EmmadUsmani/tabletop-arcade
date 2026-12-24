import {
  type AirHockeyDebugScenario,
  type AirHockeySeat,
  type AirHockeyView,
  airHockeyFrameSteps,
  airHockeyPushCooldownSteps,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepMs,
  airHockeyStepsPerSecond,
  airHockeyTable,
  clampAirHockeyMallet,
  createAirHockey,
  type DebugAutoplaySpeed,
  otherAirHockeySeat,
  stepAirHockey,
  type Vector2,
} from "@tabletop-arcade/shared";
import { AirHockeyCpu } from "./air-hockey-cpu";

const seats = [0, 1] as const;

export class RoomAirHockey {
  private state = createAirHockey();
  private targets: [Vector2, Vector2] = [...this.state.mallets];
  private lastPush: [number, number] = [-Infinity, -Infinity];
  private previousTime = 0;
  private backlog = 0;
  private readonly serveDelayTicks: number;
  private readonly cpus = [new AirHockeyCpu(0), new AirHockeyCpu(1)] as const;
  private readonly cpuSeats = new Set<AirHockeySeat>();
  private autoplay = false;
  private speed = 1;

  constructor(
    private players: AirHockeyView["seats"],
    fastMotion: boolean,
    cpuSeat?: AirHockeySeat,
  ) {
    this.serveDelayTicks = fastMotion ? 15 : airHockeyStepsPerSecond;
    if (cpuSeat !== undefined) {
      this.cpuSeats.add(cpuSeat);
      // Give the browser time to compile the rink before the CPU can rush center.
      if (!fastMotion)
        this.state = { ...this.state, serveTicks: 3 * airHockeyStepsPerSecond };
    }
  }

  get frame(): AirHockeyView["frame"] {
    const { tick, rally, puck, mallets, score, serveTicks, lastGoal, winner } =
      this.state;
    return { tick, rally, puck, mallets, score, serveTicks, lastGoal, winner };
  }

  get view(): AirHockeyView {
    return { seats: this.players, frame: this.frame };
  }

  replacePlayer(player: AirHockeyView["seats"][number], cpu: boolean) {
    const seat = this.seatOf(player.id);
    if (seat === undefined) return;
    this.players =
      seat === 0 ? [player, this.players[1]] : [this.players[0], player];
    if (cpu) this.cpuSeats.add(seat);
    else this.cpuSeats.delete(seat);
    this.cpus[seat].reset();
    this.targets[seat] = this.state.mallets[seat];
    this.lastPush[seat] = -Infinity;
  }

  setAutoplay(enabled: boolean, speed: DebugAutoplaySpeed) {
    if (this.autoplay !== enabled) {
      this.stop();
      for (const cpu of this.cpus) cpu.reset();
    }
    this.autoplay = enabled;
    this.speed = enabled && speed === "fast" ? 4 : 1;
  }

  loadDebugScenario(scenario: AirHockeyDebugScenario, hostId: string) {
    const side = this.seatOf(hostId) === 1 ? -1 : 1;
    this.state = {
      ...createAirHockey(),
      tick: this.state.tick + 1,
      rally: this.state.rally + 1,
      ...(scenario === "six_six" && { score: [6, 6] }),
      ...(scenario === "face_off" && { serveTicks: this.serveDelayTicks }),
      ...(scenario === "puck_in_your_half" && {
        puck: { x: 0, y: (side * airHockeyTable.length) / 5 },
      }),
    };
    this.autoplay = false;
    this.speed = 1;
    this.stop();
    for (const cpu of this.cpus) cpu.reset();
    this.backlog = 0;
  }

  resume(now: number) {
    this.previousTime = now;
    this.backlog = 0;
  }

  stop() {
    this.targets = [...this.state.mallets];
    this.lastPush = [-Infinity, -Infinity];
  }

  move(playerId: string, rally: number, target: Vector2, push?: true) {
    const seat = this.seatOf(playerId);
    if (
      seat === undefined ||
      this.autoplay ||
      this.cpuSeats.has(seat) ||
      this.state.winner !== null ||
      this.state.serveTicks > 0 ||
      rally !== this.state.rally
    )
      return false;
    this.targets[seat] = clampAirHockeyMallet(seat, target);
    const { tick } = this.state;
    if (push && tick - this.lastPush[seat] >= airHockeyPushCooldownSteps)
      this.lastPush[seat] = tick;
    return true;
  }

  forfeit(playerId: string) {
    const seat = this.seatOf(playerId);
    if (seat !== undefined && this.state.winner === null) {
      this.state = {
        ...this.state,
        serveTicks: 0,
        lastGoal: null,
        winner: otherAirHockeySeat(seat),
      };
    }
  }

  advance(now: number): "idle" | "frame" | "room" {
    // Cap catch-up after a long scheduler stall.
    this.backlog += Math.min(now - this.previousTime, 100) * this.speed;
    this.previousTime = now;
    const before = this.state;
    while (this.backlog >= airHockeyStepMs && this.state.winner === null) {
      this.backlog -= airHockeyStepMs;
      const targets: [Vector2, Vector2] = [...this.targets];
      for (const seat of seats) {
        if (this.state.tick - this.lastPush[seat] < airHockeyPushSteps)
          targets[seat] = airHockeyPushTarget(seat, targets[seat]);
        if (
          (this.autoplay || this.cpuSeats.has(seat)) &&
          this.state.serveTicks === 0
        ) {
          // Give the opening attack to alternating seats in all-CPU play.
          const { score } = this.state;
          const delay =
            this.autoplay && (score[0] + score[1]) % 2 === seat ? 24 : 0;
          targets[seat] = this.cpus[seat].move(this.state, delay);
        }
      }
      const next = stepAirHockey(this.state, targets, this.serveDelayTicks);
      const rallyEnded = next.rally !== this.state.rally;
      this.state = next;
      if (rallyEnded) {
        this.stop();
        for (const cpu of this.cpus) cpu.reset();
      }
    }
    if (
      this.state.rally !== before.rally ||
      (before.serveTicks > 0 && this.state.serveTicks === 0)
    ) {
      return "room";
    }
    return Math.floor(this.state.tick / airHockeyFrameSteps) >
      Math.floor(before.tick / airHockeyFrameSteps)
      ? "frame"
      : "idle";
  }

  private seatOf(playerId: string): AirHockeySeat | undefined {
    if (playerId === this.players[0].id) return 0;
    if (playerId === this.players[1].id) return 1;
  }
}
