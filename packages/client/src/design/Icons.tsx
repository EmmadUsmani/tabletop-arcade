import type { RoomGame } from "@tabletop-arcade/shared";
import { ink } from "./palette";

/** The pawn, in one flat silhouette. It is the logo and every avatar. */
export function PieceIcon({ color = "currentColor" }: { color?: string }) {
  return (
    <svg className="piece-icon" viewBox="0 0 40 48" aria-hidden="true">
      <path
        fill={color}
        d="M14 26c-.6 6-2.5 9.300-5.700 12.200C5.600 39.300 4 41 4 43.300 4 46 5.800 47 8.200 47h23.600c2.400 0 4.200-1 4.200-3.700 0-2.300-1.600-4-4.300-5.100C28.500 35.300 26.600 32 26 26z"
      />
      <circle fill={color} cx="20" cy="14.500" r="13.500" />
      <g className="piece-eyes" fill={ink}>
        <ellipse cx="15.300" cy="15" rx="2" ry="3.200" />
        <ellipse cx="24.700" cy="15" rx="2" ry="3.200" />
      </g>
    </svg>
  );
}

export function GameIcon({ game }: { game: RoomGame }) {
  if (game === "blackjack")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="31" fill="#ff5d47" />
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <path
            key={angle}
            fill="#fff"
            d="M26.500 1.500a31 31 0 0 1 11 0L35.800 12a20 20 0 0 0-7.600 0z"
            transform={`rotate(${angle} 32 32)`}
          />
        ))}
        <circle cx="32" cy="32" r="18" fill="#fff" />
        <path
          fill={ink}
          d="M32 20.500c2.200 2.600 10.500 7.300 10.500 13.300 0 3.300-2.300 5.200-5 5.200-1.600 0-2.900-.7-3.800-1.800.2 2 1.200 3.300 2.500 4.300h-8.400c1.300-1 2.300-2.300 2.500-4.300-.9 1.100-2.200 1.800-3.800 1.800-2.700 0-5-1.900-5-5.200 0-6 8.300-10.700 10.500-13.300z"
        />
      </svg>
    );
  if (game === "pool")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="31" fill={ink} />
        <circle cx="32" cy="29" r="15.500" fill="#fff" />
        <path
          fill={ink}
          fillRule="evenodd"
          d="M32 18.500c-4 0-6.600 2.200-6.600 5.200 0 1.800.9 3.200 2.300 4-2 .9-3.200 2.600-3.200 4.900 0 3.500 3 5.900 7.500 5.900s7.500-2.400 7.500-5.900c0-2.300-1.200-4-3.200-4.900 1.400-.8 2.300-2.200 2.300-4 0-3-2.600-5.200-6.600-5.200zm0 3.800c1.200 0 2 .8 2 1.900s-.8 1.900-2 1.900-2-.8-2-1.900.8-1.900 2-1.900zm0 7.400c1.500 0 2.500 1 2.500 2.400s-1 2.300-2.500 2.300-2.500-.9-2.500-2.300 1-2.400 2.500-2.400z"
        />
        <ellipse
          cx="19"
          cy="13"
          rx="6"
          ry="3.500"
          fill="#fff"
          opacity=".35"
          transform="rotate(-38 19 13)"
        />
      </svg>
    );
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="#12bfae" />
      <circle cx="32" cy="32" r="22.500" fill="#0c9c8e" />
      <circle cx="32" cy="32" r="13.500" fill="#4fe0d0" />
      <circle cx="32" cy="32" r="8" fill="#12bfae" />
    </svg>
  );
}

const glyphs = {
  sound:
    "M4 9.500h3.500L12.500 5v14l-5-4.500H4zM15.500 8.500c2 1.700 2 5.300 0 7M18 6c3.700 3 3.700 9 0 12",
  camera:
    "M4 8h3.500L9 5.500h6L16.500 8H20v10.500H4zM12 10a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400z",
  leave: "M10 4.500H5v15h5M14 8l4.500 4-4.500 4M18 12H9.500",
  tools: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5",
  text: "M5 6h14M5 10.500h14M5 15h9M5 19.500h11",
} as const;

export function Glyph({ name }: { name: keyof typeof glyphs }) {
  return (
    <svg
      className="glyph"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.600"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={glyphs[name]} />
    </svg>
  );
}
