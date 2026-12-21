import {
  airHockeyWinningScore,
  nicknameSchema,
  poolSeatCount,
  type RoomGame,
  roomGameLabels,
  soloCpuCounts,
  soloSettingsSchema,
} from "@tabletop-arcade/shared";
import { type FormEvent, useState } from "react";
import {
  AutoStandField,
  BlackjackHandsField,
  MenuBack,
  RoomGameField,
} from "./Rooms";
import type { RoomAction } from "./useRooms";

export function SoloEntry({
  act,
  disabled,
  notice,
  onBack,
}: {
  act: (intent: RoomAction) => void;
  disabled: boolean;
  notice: string;
  onBack: () => void;
}) {
  const [game, setGame] = useState<RoomGame>("blackjack");
  const [cpuCount, setCpuCount] = useState(1);
  const [error, setError] = useState("");
  const { min, max } = soloCpuCounts[game];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const nickname = nicknameSchema.safeParse(fields.get("nickname"));
    if (!nickname.success) {
      setError("Enter a nickname of 1–24 characters.");
      form.querySelector<HTMLInputElement>("input[name=nickname]")?.focus();
      return;
    }
    const settings = soloSettingsSchema.safeParse(
      game === "blackjack"
        ? {
            game,
            cpuCount,
            hands: Number(fields.get("hands")),
            autoStand: fields.has("autoStand"),
          }
        : { game, cpuCount },
    );
    if (!settings.success) {
      setError("Check the game settings and try again.");
      return;
    }
    setError("");
    act({
      type: "create_solo_room",
      nickname: nickname.data,
      settings: settings.data,
    });
  }

  return (
    <div className="menu-panel">
      <MenuBack onClick={onBack} />
      <h1>Single player</h1>
      <form className="room-form" onSubmit={submit}>
        <div className="room-fields">
          <label>
            Your nickname
            <input
              name="nickname"
              autoComplete="nickname"
              required
              maxLength={24}
            />
          </label>
          <RoomGameField
            game={game}
            onChange={(nextGame) => {
              setGame(nextGame);
              setCpuCount(1);
            }}
          />
        </div>
        {game === "air_hockey" ? (
          <p className="solo-rules">
            First to {airHockeyWinningScore} · {min} CPU opponent
          </p>
        ) : (
          <div className="room-fields">
            <label>
              CPU opponents
              <select
                value={cpuCount}
                onChange={(event) =>
                  setCpuCount(Number(event.currentTarget.value))
                }
              >
                {Array.from(
                  { length: max - min + 1 },
                  (_, index) => min + index,
                ).map((count) => (
                  <option key={count}>{count}</option>
                ))}
              </select>
            </label>
            {game === "blackjack" ? (
              <BlackjackHandsField />
            ) : (
              <p className="solo-rules" aria-live="polite">
                {cpuCount + 1 === poolSeatCount.min ? "8-ball" : "9-ball"}
              </p>
            )}
          </div>
        )}
        {game === "blackjack" && <AutoStandField />}
        {(error || notice) && (
          <p className="room-error" role="alert">
            {error || notice}
          </p>
        )}
        <button
          className="room-button primary"
          type="submit"
          disabled={disabled}
        >
          Play {roomGameLabels[game].toLowerCase()}
        </button>
      </form>
    </div>
  );
}
