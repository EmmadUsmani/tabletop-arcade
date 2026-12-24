import type { RoomGame } from "@tabletop-arcade/shared";

// Every scene and every HUD tile is drawn from this file and the matching
// custom properties at the top of styles.css.
export const ink = "#1f1140";
export const paper = "#ffffff";

export type World = {
  /** Backdrop at the horizon. The floor fades into it. */
  sky: string;
  /** Backdrop overhead. */
  zenith: string;
  /** Board pattern printed on the floor. */
  board: string;
  /** Tone-on-tone set pieces, light to deep. */
  set: readonly [string, string, string];
  /** The one contrasting accent. */
  pop: string;
};

export const worlds: Record<RoomGame, World> = {
  blackjack: {
    sky: "#ff7259",
    zenith: "#ff5746",
    board: "#f9644d",
    set: ["#ff9a80", "#ff6d55", "#e94a3b"],
    pop: "#ffd23f",
  },
  pool: {
    sky: "#ffc933",
    zenith: "#ffb01f",
    board: "#fbbd22",
    set: ["#ffe07a", "#ffc02a", "#f59f0a"],
    pop: "#ff5d47",
  },
  air_hockey: {
    sky: "#8468ff",
    zenith: "#6a4bf5",
    board: "#785bf7",
    set: ["#a793ff", "#7d60fb", "#5b3be0"],
    pop: "#ffd23f",
  },
};

/** Piece colors in seat order. Each also gets its own hat, so color is never
 * the only way to tell two players apart. */
export const pieceColors = [
  "#ffd23f",
  "#16c2ac",
  "#8f6bff",
  "#ff8ac4",
  "#2f95ff",
  "#b4dc3a",
  "#ffffff",
] as const;

export const seatPair = ["#ff6a4d", "#12bfae"] as const;

export function pieceColor(seat: number) {
  return pieceColors[seat % pieceColors.length] ?? pieceColors[0];
}

/** Readable type on a piece color. */
export const display = '"Bagel Fat One", "Arial Rounded MT Bold", sans-serif';
export const text = '"Gabarito Variable", system-ui, sans-serif';

/** Pool skips yellow and teal, which belong to its backdrop and cloth. */
export const poolPieceColors = [
  "#ff5d47",
  "#8f6bff",
  "#ff8ac4",
  "#2f95ff",
  "#ffffff",
  "#1f1140",
] as const;
