import {
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
export function HomePlayMenu({
  open,
  hover,
  notice,
}: {
  open: (g: RoomGame) => void;
  hover: (i: number) => void;
  notice: string;
}) {
  return (
    <section className="festival" aria-label="Choose a game">
      <h1>
        <span>Lucky Cats</span>
        <small>Tabletop Arcade</small>
      </h1>
      <div className="boats">
        {roomGameSchema.options.map((g, i) => (
          <button
            type="button"
            key={g}
            aria-label={roomGameLabels[g]}
            onMouseEnter={() => hover(i)}
            onMouseLeave={() => hover(-1)}
            onFocus={() => hover(i)}
            onBlur={() => hover(-1)}
            onClick={() => open(g)}
          >
            <strong>
              {roomGameLabels[g]} <b aria-hidden="true">›</b>
            </strong>
            <small>{["1–7 players", "2–6 players", "2 players"][i]}</small>
          </button>
        ))}
      </div>
      {notice && <p role="alert">{notice}</p>}
    </section>
  );
}
