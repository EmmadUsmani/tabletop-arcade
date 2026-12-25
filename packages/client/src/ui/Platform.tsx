import {
  type AirHockeyDifficulty,
  blackjackHandCounts,
  nicknameSchema,
  type Passenger,
  passengerNames,
  passengers,
  type RoomGame,
  type RoomListing,
  roomCodeLength,
  roomCodeSchema,
  roomGameLabels,
  soloCpuCounts,
} from "@tabletop-arcade/shared";
import { type FormEvent, useEffect, useRef, useState } from "react";
import type { HomeScene } from "../scenes/HomeScene";
import { homeGames } from "../scenes/HomeScene";
import { sound } from "../sound";
import type { RoomAction } from "../useRooms";
import { Button, Choice, Icon, Pin } from "./kit";
import { readLook, readNickname, saveLook, saveNickname } from "./preferences";

const carriages: Record<
  RoomGame,
  { car: string; line: string; seats: string }
> = {
  blackjack: {
    car: "The Card Car",
    line: "Most chips at the last stop wins",
    seats: "1–7 players",
  },
  pool: {
    car: "The Billiard Car",
    line: "8-ball for two, 9-ball for more",
    seats: "2–6 players",
  },
  air_hockey: {
    car: "The Hockey Car",
    line: "First to seven",
    seats: "2 players",
  },
};

type Desk = "solo" | "friends" | "join" | null;

export function Platform({
  act,
  disabled,
  notice,
  rooms,
  browserError,
  invite,
  scene,
  connected,
}: {
  act: (intent: RoomAction) => void;
  disabled: boolean;
  notice: string;
  rooms?: RoomListing[];
  browserError: string;
  invite?: string;
  scene?: HomeScene;
  connected: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const [desk, setDesk] = useState<Desk>(invite ? "join" : null);
  const [look, setLook] = useState<Passenger>(readLook);
  const [nickname, setNickname] = useState(readNickname);
  const [error, setError] = useState("");
  const [cpus, setCpus] = useState<Record<RoomGame, number>>({
    blackjack: 3,
    pool: 1,
    air_hockey: 1,
  });
  const [hands, setHands] = useState<(typeof blackjackHandCounts)[number]>(10);
  const [autoStand, setAutoStand] = useState(false);
  const [aimGuide, setAimGuide] = useState(true);
  const [difficulty, setDifficulty] = useState<AirHockeyDifficulty>("medium");
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(invite ?? "");
  const nameField = useRef<HTMLInputElement>(null);
  const game = homeGames[selected] as RoomGame;
  const { car, line, seats } = carriages[game];

  useEffect(() => {
    if (scene) scene.look = look;
  }, [scene, look]);
  useEffect(() => {
    if (scene) scene.busy = desk !== null;
  }, [scene, desk]);
  useEffect(() => {
    if (invite) {
      setCode(invite);
      setDesk("join");
    }
  }, [invite]);

  function walk(by: number) {
    const next = Math.max(0, Math.min(2, selected + by));
    if (next === selected) return;
    setSelected(next);
    scene?.select(next);
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === "Escape") setDesk(null);
      if (desk) return;
      if (event.key === "ArrowLeft") walk(-1);
      if (event.key === "ArrowRight") walk(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function changeLook(by: number) {
    const next =
      passengers[
        (passengers.indexOf(look) + by + passengers.length) % passengers.length
      ] ?? "fox";
    setLook(next);
    saveLook(next);
    sound.tick();
  }

  function nameFor(required: boolean) {
    const parsed = nicknameSchema.safeParse(nickname || (required ? "" : "Me"));
    if (parsed.success) return parsed.data;
    setError("Write a name on your ticket first.");
    nameField.current?.focus();
  }

  const settings = {
    blackjack: { game: "blackjack", hands, autoStand },
    pool: { game: "pool", aimGuide },
    air_hockey: { game: "air_hockey", difficulty },
  } as const;

  function board(event: FormEvent) {
    event.preventDefault();
    if (disabled) return;
    setError("");
    if (desk === "join") {
      const name = nameFor(true);
      const parsed = roomCodeSchema.safeParse(code.trim().toUpperCase());
      if (!name) return;
      if (!parsed.success) {
        setError(`A ticket number has ${roomCodeLength} letters and digits.`);
        return;
      }
      sound.punch();
      act({ type: "join_room", nickname: name, look, code: parsed.data });
      return;
    }
    const name = nameFor(desk === "friends");
    if (!name) return;
    sound.punch();
    if (desk === "solo") {
      const cpuCount = cpus[game];
      act({
        type: "create_solo_room",
        nickname: name,
        look,
        settings:
          game === "blackjack"
            ? { ...settings.blackjack, cpuCount }
            : game === "pool"
              ? { ...settings.pool, cpuCount }
              : { ...settings.air_hockey, cpuCount: 1 },
      });
    } else {
      act({
        type: "create_room",
        nickname: name,
        look,
        name: `${name}’s ${roomGameLabels[game].toLowerCase()}`.slice(0, 40),
        visibility: open ? "public" : "private",
        ...settings[game],
      });
    }
  }

  const { min, max } = soloCpuCounts[game];
  const nameInput = (
    <label className="field">
      <span>Passenger</span>
      <input
        ref={nameField}
        name="nickname"
        aria-label="Your nickname"
        autoComplete="nickname"
        maxLength={24}
        placeholder={desk === "solo" ? "Me" : "Your name"}
        value={nickname}
        onChange={(event) => {
          setNickname(event.currentTarget.value);
          saveNickname(event.currentTarget.value);
          setError("");
        }}
      />
    </label>
  );

  return (
    <main className="platform" data-game={game}>
      <h1 className="sr-only">Tabletop Arcade</h1>
      <Pin name="you" className="you">
        <div className="you-tag">
          <button
            type="button"
            className="nudge"
            aria-label="Previous passenger"
            onClick={() => changeLook(-1)}
          >
            ‹
          </button>
          <span className="you-name">{passengerNames[look]}</span>
          <button
            type="button"
            className="nudge"
            aria-label="Next passenger"
            onClick={() => changeLook(1)}
          >
            ›
          </button>
        </div>
      </Pin>

      {!desk && (
        <>
          <button
            type="button"
            className="walk walk-left"
            aria-label="Previous carriage"
            disabled={selected === 0}
            onClick={() => walk(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            className="walk walk-right"
            aria-label="Next carriage"
            disabled={selected === 2}
            onClick={() => walk(1)}
          >
            ›
          </button>
          <section className="desk" aria-label={car}>
            <div className="desk-title">
              <h2>{roomGameLabels[game]}</h2>
              <p>
                {line} · {seats}
              </p>
            </div>
            <div className="desk-actions">
              <Button kind="go" onClick={() => setDesk("solo")}>
                Play now
              </Button>
              <Button kind="warm" onClick={() => setDesk("friends")}>
                With friends
              </Button>
            </div>
          </section>
          <section className="departures" aria-label="Departures">
            <h2>
              Departures
              {!connected && <i className="wire">connecting…</i>}
            </h2>
            <ul>
              {rooms?.slice(0, 3).map((room) => (
                <li key={room.code}>
                  <button
                    type="button"
                    disabled={
                      disabled ||
                      room.status !== "waiting" ||
                      room.seatsTaken >= room.seatCount
                    }
                    onClick={() => {
                      setCode(room.code);
                      setDesk("join");
                    }}
                  >
                    <span className="flap-name">{room.name}</span>
                    <span>
                      {room.status === "waiting"
                        ? `${room.seatsTaken}/${room.seatCount}`
                        : "gone"}
                    </span>
                  </button>
                </li>
              ))}
              {(rooms?.length ?? 0) === 0 && (
                <li className="flap-empty">
                  {browserError || "No open trains yet"}
                </li>
              )}
            </ul>
            <Button
              kind="plain"
              className="small"
              onClick={() => {
                setCode("");
                setDesk("join");
              }}
            >
              I have a ticket
            </Button>
          </section>
        </>
      )}

      {desk && (
        <form
          className="ticket"
          data-game={game}
          onSubmit={board}
          aria-label="Ticket"
          noValidate
        >
          <header>
            <span className="ticket-line">
              {desk === "join" ? "Boarding pass" : car}
            </span>
            <strong>
              {desk === "join"
                ? "Join a friend"
                : desk === "solo"
                  ? `${roomGameLabels[game]}, solo`
                  : `${roomGameLabels[game]} with friends`}
            </strong>
          </header>
          <div className="ticket-body">
            {nameInput}
            {desk === "join" && (
              <label className="field">
                <span>Ticket no.</span>
                <input
                  name="code"
                  aria-label="Room code"
                  className="code"
                  autoCapitalize="characters"
                  autoComplete="off"
                  maxLength={roomCodeLength}
                  value={code}
                  onChange={(event) =>
                    setCode(event.currentTarget.value.toUpperCase())
                  }
                />
              </label>
            )}
            {desk === "solo" && max > min && (
              <Choice
                legend="CPU opponents"
                name="cpus"
                options={Array.from(
                  { length: max - min + 1 },
                  (_, i) => min + i,
                )}
                value={cpus[game]}
                onChange={(value) => setCpus({ ...cpus, [game]: value })}
              />
            )}
            {desk !== "join" && game === "blackjack" && (
              <>
                <Choice
                  legend="Hands"
                  name="hands"
                  options={blackjackHandCounts}
                  value={hands}
                  onChange={setHands}
                />
                <Choice
                  legend="Slow players"
                  name="autoStand"
                  options={["wait", "stand after 30s"]}
                  value={autoStand ? "stand after 30s" : "wait"}
                  onChange={(value) => setAutoStand(value !== "wait")}
                />
              </>
            )}
            {desk !== "join" && game === "pool" && (
              <Choice
                legend="Aim guide"
                name="aimGuide"
                options={["on", "off"]}
                value={aimGuide ? "on" : "off"}
                onChange={(value) => setAimGuide(value === "on")}
              />
            )}
            {desk !== "join" && game === "air_hockey" && (
              <Choice
                legend="CPU skill"
                name="difficulty"
                options={["easy", "medium", "hard"] as const}
                value={difficulty}
                onChange={setDifficulty}
              />
            )}
            {desk === "friends" && (
              <Choice
                legend="Who can board"
                name="visibility"
                options={["anyone with the ticket", "anyone at all"]}
                value={open ? "anyone at all" : "anyone with the ticket"}
                onChange={(value) => setOpen(value === "anyone at all")}
              />
            )}
          </div>
          {(error || notice) && (
            <p className="ticket-error" role="alert">
              {error || notice}
            </p>
          )}
          <footer>
            <Button
              kind="quiet"
              onClick={() => {
                setDesk(null);
                setError("");
              }}
            >
              Back
            </Button>
            <Button kind="go" type="submit" disabled={disabled}>
              {desk === "friends"
                ? "Open the carriage"
                : desk === "join"
                  ? "Board"
                  : "All aboard"}
            </Button>
          </footer>
          <span className="ticket-stamp" aria-hidden="true">
            <Icon name={look} />
          </span>
        </form>
      )}
    </main>
  );
}
