import type { RoomGame } from "@tabletop-arcade/shared";
import type { RoomAction } from "./useRooms";
export function quickPlay(game: RoomGame, nickname: string): RoomAction {
  return {
    type: "create_solo_room",
    nickname: nickname || "Me",
    settings:
      game === "blackjack"
        ? { game, cpuCount: 2, hands: 5, autoStand: false }
        : { game, cpuCount: 1 },
  };
}
