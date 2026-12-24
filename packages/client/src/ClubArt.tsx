import type { RoomGame } from "@tabletop-arcade/shared";

export function Sun() {
  return (
    <svg className="sun" aria-hidden="true" viewBox="0 0 100 100">
      <polygon
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="4"
        fill="#ffcc36"
        points={Array.from({ length: 28 }, (_, i) => {
          const a = (i * Math.PI) / 14,
            r = i % 2 ? 36 : 48;
          return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r].join(",");
        }).join(" ")}
      />
      <g transform="rotate(-12 50 50)" fill="currentColor">
        <ellipse cx="39" cy="42" rx="4" ry="10" />
        <ellipse cx="61" cy="42" rx="4" ry="10" />
        <path
          d="M29 57 Q50 84 71 57 M26 59l6-5m36 0 6 5"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    </svg>
  );
}

export function GameArt({ game }: { game: RoomGame }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 68"
      fill="#fffdf2"
      stroke="#14264b"
      strokeWidth="3"
      strokeLinejoin="round"
    >
      {game === "blackjack" ? (
        <>
          <g transform="rotate(-17 31 34)">
            <rect x="10" y="8" width="37" height="51" rx="5" fill="#fd5641" />
            <path
              d="M17 15h23v37H17z"
              fill="none"
              stroke="white"
              strokeWidth="2"
            />
          </g>
          <g transform="rotate(12 48 34)">
            <rect x="29" y="7" width="38" height="53" rx="5" />
            <path
              fill="#14264b"
              d="M48 21C37 32 34 37 39 40Q43 43 48 38L44 46H52L48 38Q53 43 57 40C62 37 59 32 48 21Z"
            />
          </g>
        </>
      ) : game === "pool" ? (
        <>
          <circle cx="49" cy="27" r="20" fill="#ffd034" />
          <circle cx="32" cy="39" r="24" fill="#15284e" />
          <circle cx="35" cy="35" r="15" />
          <text
            x="35"
            y="43"
            stroke="none"
            fill="#15284e"
            fontSize="23"
            fontWeight="1000"
            textAnchor="middle"
            transform="rotate(18 35 35)"
          >
            8
          </text>
          <path
            d="M15 33q2-6 7-8"
            stroke="white"
            fill="none"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <ellipse cx="60" cy="19" rx="16" ry="8" fill="#14264b" />
          <ellipse cx="60" cy="15" rx="16" ry="8" fill="#ffcb36" />
          <path d="M6 42v7C6 66 61 66 61 49v-7" fill="#cd333d" />
          <ellipse cx="33.5" cy="42" rx="27.5" ry="13" fill="#ff5942" />
          <path
            d="M22 41L20 24Q34 10 47 24L45 41Q34 49 22 41Z"
            fill="#ff5942"
          />
          <ellipse cx="33.5" cy="24" rx="13.5" ry="7" fill="#fff3dd" />
        </>
      )}
    </svg>
  );
}
