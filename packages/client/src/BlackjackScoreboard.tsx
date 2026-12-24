import {
  type BlackjackView,
  rankBlackjackPlayers,
} from "@tabletop-arcade/shared";
import { type CSSProperties, useLayoutEffect, useRef } from "react";
import { pieceColor } from "./design/palette";

export function BlackjackScoreboard({
  game,
  playerId,
}: {
  game: BlackjackView;
  playerId: string;
}) {
  const body = useRef<HTMLTableSectionElement>(null);
  const previousTops = useRef(new Map<HTMLTableRowElement, number>());
  const ranked = rankBlackjackPlayers(game.players);

  useLayoutEffect(() => {
    if (!body.current) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rows = Array.from(body.current.rows, (row) => ({
      row,
      top: row.offsetTop,
    }));
    for (const { row, top } of rows) {
      const previousTop = previousTops.current.get(row);
      if (previousTop === undefined || previousTop === top) continue;
      // Preserve a row's visual position if another update arrives mid-slide.
      const visibleTop = row.getBoundingClientRect().top;
      for (const animation of row.getAnimations()) animation.cancel();
      if (!reducedMotion.matches) {
        const distance =
          previousTop - top + visibleTop - row.getBoundingClientRect().top;
        row.animate(
          [
            { transform: `translateY(${distance}px)` },
            { transform: "translateY(0)" },
          ],
          { duration: 250, easing: "ease-out" },
        );
      }
    }
    previousTops.current = new Map(rows.map(({ row, top }) => [row, top]));
  });

  return (
    <section
      className="scoreboard blackjack-scoreboard"
      aria-label="Blackjack scoreboard"
    >
      <table>
        <thead>
          <tr>
            <th scope="col">Place</th>
            <th scope="col">Player</th>
            <th scope="col">Chips</th>
            <th scope="col">Bet</th>
          </tr>
        </thead>
        <tbody ref={body}>
          {ranked.map(({ player, place }) => {
            const bet = player.hands.reduce(
              (total, hand) => total + (hand.outcome === null ? hand.bet : 0),
              0,
            );
            return (
              <tr key={player.id} data-own={player.id === playerId}>
                <td>{place}</td>
                <th scope="row">
                  <i
                    className="piece-dot"
                    style={
                      {
                        "--piece": pieceColor(
                          game.players.findIndex(({ id }) => id === player.id),
                        ),
                      } as CSSProperties
                    }
                  />
                  {player.nickname}
                  {player.id === playerId && (
                    <span className="seat-you"> (you)</span>
                  )}
                </th>
                <td>{player.chips}</td>
                <td>{bet || "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
