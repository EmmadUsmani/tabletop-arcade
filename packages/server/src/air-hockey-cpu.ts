import {
  type AirHockeySeat,
  type AirHockeyState,
  airHockeyStepsPerSecond,
  airHockeyTable,
  clampAirHockeyMallet,
  moveAirHockeyMallet,
  type Vector2,
} from "@tabletop-arcade/shared";

const medium = {
  reactionSteps: 12,
  openingWaitSteps: 36,
  topSpeed: 2.55,
  aimError: 0.028,
};

export class AirHockeyCpu {
  private observed?: AirHockeyState;
  private target?: Vector2;
  private openingEnds = 0;

  constructor(
    readonly seat: AirHockeySeat,
    private readonly difficulty = medium,
  ) {}

  reset() {
    this.observed = undefined;
    this.target = undefined;
  }

  move(state: AirHockeyState, openingDelaySteps = 0): Vector2 {
    if (!this.observed) {
      this.observed = state;
      this.openingEnds =
        state.tick + this.difficulty.openingWaitSteps + openingDelaySteps;
    } else if (
      state.tick - this.observed.tick >=
      this.difficulty.reactionSteps
    ) {
      this.target = this.pickTarget(this.observed);
      this.observed = state;
    }
    const mallet = state.mallets[this.seat];
    return moveAirHockeyMallet(
      mallet,
      this.target ?? mallet,
      1 / airHockeyStepsPerSecond,
      this.difficulty.topSpeed,
    );
  }

  private pickTarget({
    mallets,
    puck,
    velocity,
    score,
    tick,
  }: AirHockeyState): Vector2 {
    const side = this.seat === 0 ? 1 : -1;
    const depth = side * puck.y;
    const towardOwnGoal = side * velocity.y;
    const guardDepth = 0.72;
    const error =
      this.difficulty.aimError * ((score[0] + score[1]) % 2 ? -1 : 1);
    const waitingAtCenter =
      tick < this.openingEnds && puck.x === 0 && puck.y === 0;

    let x = puck.x * 0.65 + error;
    let y = side * guardDepth;
    if (towardOwnGoal > 0.65 && depth < guardDepth) {
      // Estimate the intercept without predicting a rail bounce.
      const travel = Math.min(0.3, (guardDepth - depth) / towardOwnGoal);
      x = puck.x + velocity.x * travel + error;
    } else if (depth >= -0.015 && towardOwnGoal > -0.45 && !waitingAtCenter) {
      // Approach the puck from slightly outside its line to the far goal.
      x = puck.x * 1.07 + error;
      y = puck.y - side * 0.16;
      const mallet = mallets[this.seat];
      const malletDepth = side * mallet.y;
      if (depth > 0.15 && malletDepth < depth + 0.045) {
        // Circle around a puck behind the mallet and sweep sideways at the rail.
        const back = airHockeyTable.length / 2 - airHockeyTable.malletRadius;
        const behind = Math.min(back, depth + 0.16);
        if (malletDepth >= behind - 0.015) {
          y = side * behind;
        } else {
          const flank = puck.x + (puck.x >= 0 ? -0.18 : 0.18);
          x = flank;
          y = Math.abs(mallet.x - flank) <= 0.025 ? side * behind : mallet.y;
        }
      }
    }
    return clampAirHockeyMallet(this.seat, { x, y });
  }
}
