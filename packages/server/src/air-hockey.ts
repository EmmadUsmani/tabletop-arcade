import {
  type AirHockeySeat,
  type AirHockeyView,
  airHockeyFrameSteps,
  airHockeyPushCooldownSteps,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepMs,
  airHockeyStepsPerSecond,
  clampAirHockeyMallet,
  createAirHockey,
  otherAirHockeySeat,
  stepAirHockey,
  type Vector2,
} from "@tabletop-arcade/shared";
import { AirHockeyCpu } from "./air-hockey-cpu";

export class RoomAirHockey {
  private state = createAirHockey();
  private targets: [Vector2, Vector2] = [...this.state.mallets];
  private lastPush: [number, number] = [-Infinity, -Infinity];
  private previousTime = 0;
  private backlog = 0;
  private readonly serveDelayTicks: number;
  private readonly cpu?: AirHockeyCpu;

  constructor(
    private readonly seats: AirHockeyView["seats"],
    fastMotion: boolean,
    cpuSeat?: AirHockeySeat,
  ) {
    this.serveDelayTicks = fastMotion ? 15 : airHockeyStepsPerSecond;
    if (cpuSeat !== undefined) this.cpu = new AirHockeyCpu(cpuSeat);
  }

  get frame(): AirHockeyView["frame"] {
    const { tick, puck, mallets, score, serveTicks, lastGoal, winner } =
      this.state;
    return { tick, puck, mallets, score, serveTicks, lastGoal, winner };
  }

  get view(): AirHockeyView {
    return { seats: this.seats, frame: this.frame };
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
    const [first, second] = this.state.score;
    if (
      seat === undefined ||
      seat === this.cpu?.seat ||
      this.state.winner !== null ||
      this.state.serveTicks > 0 ||
      rally !== first + second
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
    this.backlog += Math.min(now - this.previousTime, 100);
    this.previousTime = now;
    const before = this.state;
    while (this.backlog >= airHockeyStepMs && this.state.winner === null) {
      this.backlog -= airHockeyStepMs;
      const targets: [Vector2, Vector2] = [...this.targets];
      for (const seat of [0, 1] as const) {
        if (this.state.tick - this.lastPush[seat] < airHockeyPushSteps)
          targets[seat] = airHockeyPushTarget(seat, targets[seat]);
      }
      if (this.cpu && this.state.serveTicks === 0)
        targets[this.cpu.seat] = this.cpu.move(this.state);
      const next = stepAirHockey(this.state, targets, this.serveDelayTicks);
      const scored = next.score !== this.state.score;
      this.state = next;
      if (scored) {
        this.stop();
        this.cpu?.reset();
      }
    }
    if (
      this.state.score !== before.score ||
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
    if (playerId === this.seats[0].id) return 0;
    if (playerId === this.seats[1].id) return 1;
  }
}
