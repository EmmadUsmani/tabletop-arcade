import {
  type AirHockeyDifficulty,
  type AirHockeySeat,
  type AirHockeyState,
  airHockeyStepsPerSecond,
  airHockeyTable,
  clampAirHockeyMallet,
  moveAirHockeyMallet,
  type Vector2,
} from "@tabletop-arcade/shared";

/** Every level is the same player with different reflexes and aim. */
export const airHockeyCpuLevels = {
  easy: {
    reactionSteps: 17,
    openingWaitSteps: 54,
    topSpeed: 1.85,
    aimError: 0.05,
  },
  medium: {
    reactionSteps: 12,
    openingWaitSteps: 36,
    topSpeed: 2.55,
    aimError: 0.028,
  },
  hard: {
    reactionSteps: 10,
    openingWaitSteps: 30,
    topSpeed: 2.85,
    aimError: 0.022,
  },
} as const satisfies Record<AirHockeyDifficulty, object>;

const back = airHockeyTable.length / 2 - airHockeyTable.malletRadius;
const sideRail = airHockeyTable.width / 2 - airHockeyTable.puckRadius;
const malletSide = airHockeyTable.width / 2 - airHockeyTable.malletRadius;
const contactRadius = airHockeyTable.malletRadius + airHockeyTable.puckRadius;
const flankDistance = contactRadius + 0.055;

export class AirHockeyCpu {
  private observed?: AirHockeyState;
  private target?: Vector2;
  private recovery?: { puck: Vector2; waypoints: Vector2[]; retry: boolean };
  private openingEnds = 0;

  constructor(
    readonly seat: AirHockeySeat,
    private readonly difficulty: (typeof airHockeyCpuLevels)[AirHockeyDifficulty] = airHockeyCpuLevels.medium,
  ) {}

  reset() {
    this.observed = undefined;
    this.target = undefined;
    this.recovery = undefined;
  }

  move(state: AirHockeyState, openingDelaySteps = 0): Vector2 {
    const mallet = state.mallets[this.seat];
    const recovery = this.recovery;
    const waypoint = recovery?.waypoints[0];
    if (waypoint && waypoint.x === mallet.x && waypoint.y === mallet.y) {
      recovery.waypoints.shift();
    }
    if (!this.observed) {
      this.observed = state;
      this.openingEnds =
        state.tick + this.difficulty.openingWaitSteps + openingDelaySteps;
    } else if (
      state.tick - this.observed.tick >=
      this.difficulty.reactionSteps
    ) {
      this.target = this.pickTarget(this.observed, mallet);
      this.observed = state;
    }
    return moveAirHockeyMallet(
      mallet,
      this.recovery?.waypoints[0] ?? this.target ?? mallet,
      1 / airHockeyStepsPerSecond,
      this.difficulty.topSpeed,
    );
  }

  private pickTarget(
    { puck, velocity, score, tick }: AirHockeyState,
    mallet: Vector2,
  ): Vector2 | undefined {
    const side = this.seat === 0 ? 1 : -1;
    const depth = side * puck.y;
    const towardOwnGoal = side * velocity.y;
    const guardDepth = 0.76;
    const error =
      this.difficulty.aimError * ((score[0] + score[1]) % 2 ? -1 : 1);
    const waitingAtCenter =
      tick < this.openingEnds && puck.x === 0 && puck.y === 0;

    if (towardOwnGoal > 0.65 && depth < guardDepth) {
      this.recovery = undefined;
      // Allow for one near-term rail bounce and leave some room for a miss.
      const travel = Math.min(0.18, (guardDepth - depth) / towardOwnGoal);
      const projectedX = puck.x + velocity.x * travel;
      const x =
        Math.abs(projectedX) > sideRail
          ? Math.sign(projectedX) * (2 * sideRail - Math.abs(projectedX))
          : projectedX;
      return clampAirHockeyMallet(this.seat, {
        x: x * 0.9 + error,
        y: side * guardDepth,
      });
    }

    const attacking =
      depth >= -0.015 && towardOwnGoal > -0.45 && !waitingAtCenter;
    if (attacking) {
      const previous = this.recovery;
      const samePuck =
        previous &&
        Math.hypot(puck.x - previous.puck.x, puck.y - previous.puck.y) < 0.085;
      if (samePuck && previous.waypoints.length) return;
      if (
        (depth >= 0.15 && depth + 0.045 > side * mallet.y) ||
        (depth >= 0 && Math.abs(puck.x) > sideRail - 0.1)
      ) {
        const retry = !!samePuck && !previous.retry;
        const waypoints = this.clearPath(puck, mallet, side, error, retry);
        this.recovery = { puck, waypoints, retry };
        return;
      }
      // Approach the puck from slightly outside its line to the far goal.
      this.recovery = undefined;
      return clampAirHockeyMallet(this.seat, {
        x: puck.x * 1.07 + error,
        y: puck.y - side * 0.16,
      });
    }
    this.recovery = undefined;
    return clampAirHockeyMallet(this.seat, {
      x: puck.x * 0.65 + error,
      y: side * guardDepth,
    });
  }

  private clearPath(
    puck: Vector2,
    mallet: Vector2,
    side: number,
    error: number,
    retry: boolean,
  ): Vector2[] {
    const depth = side * puck.y;
    const malletDepth = side * mallet.y;
    const outward = Math.sign(puck.x || error) || 1;
    const flank = puck.x - outward * flankDistance;
    const path: Vector2[] = [];
    const add = (x: number, depth: number) => {
      const next = clampAirHockeyMallet(this.seat, { x, y: side * depth });
      const previous = path.at(-1) ?? mallet;
      if (next.x !== previous.x || next.y !== previous.y) path.push(next);
    };
    if (depth > back - 0.03 && Math.abs(puck.x) > 0.35) {
      // Cut in from the side rail and let a glancing shot bank off the end.
      // Moving inward during the stroke leaves room for the rebound.
      const startDepth = depth - 0.145;
      if (malletDepth > startDepth && (mallet.x - flank) * outward > 0) {
        add(mallet.x, startDepth);
      }
      const reach = Math.sqrt(contactRadius ** 2 - (depth - back) ** 2);
      add(puck.x - outward * (retry ? 0.065 : 0.03), startDepth);
      add(
        puck.x - outward * (reach + (retry ? 0.004 : 0.014)) + error * 0.04,
        back,
      );
    } else if (depth > back - contactRadius) {
      // With little room behind the puck, sweep outward from the goal.
      if ((mallet.x - flank) * outward > 0 || malletDepth < back - 0.01) {
        if (
          Math.abs(malletDepth - depth) < contactRadius &&
          (mallet.x - puck.x) * outward > -contactRadius
        ) {
          add(mallet.x, depth - flankDistance);
          add(flank, depth - flankDistance);
        } else {
          add(flank, malletDepth);
        }
        add(flank, back);
      }
      add(puck.x + outward * 0.06, back);
    } else {
      // Take a lane around the puck, line up behind it, and drive up-table.
      const strikeX = puck.x * 1.16 + error;
      const setupDepth = Math.min(back, depth + flankDistance);
      if (malletDepth < depth + contactRadius) {
        const offset = mallet.x - puck.x;
        const lane = puck.x + Math.sign(offset || -outward) * flankDistance;
        const flankX = Math.abs(lane) <= malletSide ? lane : flank;
        const approachX = Math.abs(offset) < contactRadius ? flankX : mallet.x;
        add(approachX, malletDepth);
        add(approachX, setupDepth);
      }
      add(strikeX, setupDepth);
      add(strikeX, depth - 0.16);
    }
    return path;
  }
}
