import {
  type AirHockeyFrame,
  type AirHockeySeat,
  type AirHockeyState,
  airHockeyStepMs,
  airHockeyTable,
  createAirHockey,
  otherAirHockeySeat,
  stepAirHockey,
  type Vector2,
} from "@tabletop-arcade/shared";

const { malletRadius, puckRadius } = airHockeyTable;

/**
 * Plays the rink forward between server frames with the same rules the server
 * uses, so your mallet and the puck answer your hand at once. The server's
 * word is final: its frames pull the picture back whenever they differ.
 */
export class Rink {
  state: AirHockeyState = createAirHockey();
  readonly drift = { x: 0, y: 0 };
  private carry = 0;
  private trusted = 0;
  private rivalStep: Vector2 = { x: 0, y: 0 };
  onKnock?: (
    kind: "mallet" | "rail",
    force: number,
    at: Vector2,
    seat?: AirHockeySeat,
  ) => void;

  receive(
    frame: AirHockeyFrame,
    seat: AirHockeySeat,
    now: number,
    mine = true,
  ) {
    const rival = otherAirHockeySeat(seat);
    const last = this.state;
    if (
      frame.rally !== last.rally ||
      frame.serveTicks > 0 ||
      frame.winner !== null
    ) {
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
    if (Math.hypot(this.drift.x, this.drift.y) > 0.3)
      this.drift.x = this.drift.y = 0;
    this.state = { ...frame, mallets, cornerStallTicks: 0 };
  }

  advance(
    seconds: number,
    seat: AirHockeySeat,
    target: Vector2 | undefined,
    now: number,
  ) {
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
      targets[rival] = {
        x: before.mallets[rival].x + this.rivalStep.x,
        y: before.mallets[rival].y + this.rivalStep.y,
      };
      const next = stepAirHockey(before, targets);
      // Only the server scores. Let the puck rest in the slot until it does.
      if (next.rally !== before.rally) {
        this.state = {
          ...before,
          mallets: next.mallets,
          velocity: { x: 0, y: 0 },
        };
        continue;
      }
      const jolt = Math.hypot(
        next.velocity.x - before.velocity.x,
        next.velocity.y - before.velocity.y,
      );
      if (jolt > 0.14) {
        const near = ([0, 1] as const).find(
          (index) =>
            Math.hypot(
              next.puck.x - next.mallets[index].x,
              next.puck.y - next.mallets[index].y,
            ) <
            malletRadius + puckRadius + 0.03,
        );
        if (near === seat) this.trusted = now + 110;
        this.onKnock?.(
          near === undefined ? "rail" : "mallet",
          Math.min(1, jolt / 4.5),
          next.puck,
          near,
        );
      }
      this.state = next;
    }
  }
}
