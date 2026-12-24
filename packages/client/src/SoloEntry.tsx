import {
  airHockeyWinningScore,
  nicknameSchema,
  poolSeatCount,
  type RoomGame,
  roomGameLabels,
  soloCpuCounts,
  soloSettingsSchema,
} from "@tabletop-arcade/shared";
import { type FormEvent, useEffect, useState } from "react";
import { PieceIcon } from "./design/Icons";
import { pieceColor } from "./design/palette";
import {
  AutoStandField,
  BlackjackHandsField,
  MenuBack,
  RoomGameField,
} from "./Rooms";
import type { RoomAction } from "./useRooms";

const defaultNickname = "Me";
const nicknameKey = "tabletop-arcade:solo-nickname";

function readNickname() {
  try {
    const saved = nicknameSchema.safeParse(localStorage.getItem(nicknameKey));
    return saved.success ? saved.data : "";
  } catch {
    return "";
  }
}

export function SoloEntry({
  act,
  disabled,
  notice,
  game,
  onGameChange,
  onGuests,
  onBack,
}: {
  act: (intent: RoomAction) => void;
  disabled: boolean;
  notice: string;
  game: RoomGame;
  onGameChange: (game: RoomGame) => void;
  /** Seats the opponents around the table in the background. */
  onGuests: (count: number) => void;
  onBack: () => void;
}) {
  const [cpuCount, setCpuCount] = useState(1);
  const [error, setError] = useState("");
  const [savedNickname] = useState(readNickname);
  const { min, max } = soloCpuCounts[game];
  useEffect(() => onGuests(cpuCount), [cpuCount, onGuests]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const nickname = nicknameSchema.safeParse(
      String(fields.get("nickname") ?? "").trim() || defaultNickname,
    );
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
    <div className="menu-panel solo-panel">
      <MenuBack onClick={onBack} />
      <h1>Single player</h1>
      <form className="room-form" onSubmit={submit}>
        <div className="room-fields">
          <label>
            Your nickname
            <input
              className="solo-nickname"
              name="nickname"
              autoComplete="nickname"
              placeholder={defaultNickname}
              defaultValue={savedNickname}
              maxLength={24}
              onChange={(event) => {
                try {
                  localStorage.setItem(nicknameKey, event.currentTarget.value);
                } catch {
                  // The form still works when browser storage is unavailable.
                }
              }}
            />
          </label>
          <RoomGameField
            game={game}
            onChange={(nextGame) => {
              onGameChange(nextGame);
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
        {game !== "air_hockey" && (
          // A direct way to pick the same number. The menu above is the
          // accessible control.
          <div className="piece-strip" aria-hidden="true">
            {Array.from({ length: max + 1 }, (_, index) => index).map(
              (index) => (
                <button
                  key={index}
                  type="button"
                  tabIndex={-1}
                  data-seated={index <= cpuCount}
                  onClick={() =>
                    setCpuCount(
                      Math.max(min, index === cpuCount ? index - 1 : index),
                    )
                  }
                >
                  <PieceIcon color={pieceColor(index)} />
                </button>
              ),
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
          className="room-button primary large"
          type="submit"
          disabled={disabled}
        >
          Play {roomGameLabels[game].toLowerCase()}
        </button>
      </form>
    </div>
  );
}
