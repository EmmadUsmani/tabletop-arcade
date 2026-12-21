import {
  createPoolBall,
  createPoolGame,
  type PoolDebugScenario,
  type PoolState,
  poolTable,
} from "@tabletop-arcade/shared";

export function createPoolDebugScenario(
  scenario: PoolDebugScenario,
  playerIds: readonly string[],
): PoolState | null {
  const state = createPoolGame(playerIds);
  const { length, width } = poolTable;
  const ball = (number: number, x: number, y: number) =>
    createPoolBall(number, { x: x * length, y: y * width });
  const cue = ball(0, 0.77, 0.54);
  const solidsPlayerId = state.mode === "8-ball" ? state.turnId : null;

  switch (scenario) {
    case "break":
      return state;
    case "ball_in_hand":
      return {
        ...state,
        isBreak: false,
        ballInHand: true,
        balls: [
          ball(1, 0.38, 0.18),
          ball(5, 0.55, 0.76),
          ball(8, 0.76, 0.29),
          ball(9, 0.66, 0.63),
        ],
        solidsPlayerId,
      };
    case "one_ball_left":
      return {
        ...state,
        isBreak: false,
        balls:
          state.mode === "8-ball"
            ? [
                cue,
                ball(3, 0.9, 0.24),
                ball(8, 0.42, 0.68),
                ball(11, 0.24, 0.34),
              ]
            : [cue, ball(8, 0.9, 0.24), ball(9, 0.42, 0.68)],
        solidsPlayerId,
      };
    case "shot_on_8":
      if (state.mode !== "8-ball") return null;
      return {
        ...state,
        isBreak: false,
        balls: [cue, ball(8, 0.9, 0.24), ball(11, 0.24, 0.34)],
        solidsPlayerId,
      };
  }
}
