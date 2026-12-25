import {
  type BlackjackAction,
  type BlackjackCard,
  type BlackjackRoomSnapshot,
  type BlackjackView,
  blackjackTotal,
} from "@tabletop-arcade/shared";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { type BlackjackScene, tokens } from "../scenes/BlackjackScene";
import { sound } from "../sound";
import type { RoomAction } from "../useRooms";
import { Terminus } from "./Carriage";
import { Button, Icon, Pin } from "./kit";

const results = {
  blackjack: "Blackjack",
  win: "Win",
  push: "Push",
  loss: "Loss",
} as const;
const verbs: Record<BlackjackAction, { label: string; key: string }> = {
  hit: { label: "Hit", key: "H" },
  stand: { label: "Stand", key: "S" },
  double: { label: "Double", key: "D" },
  split: { label: "Split", key: "P" },
};

function totalText(cards: readonly (BlackjackCard | null)[]) {
  const known = cards.filter((card) => card !== null);
  if (!known.length) return "";
  const { total, soft } = blackjackTotal(known);
  return `${soft && total < 21 && known.length === cards.length ? `${total - 10}/` : ""}${total}`;
}

function place(view: BlackjackView, id: string) {
  const chips = view.players.find((player) => player.id === id)?.chips ?? 0;
  return 1 + view.players.filter((player) => player.chips > chips).length;
}
const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;

/** The hands of the game, drawn as stops along the line. */
function Route({
  round,
  hands,
  done,
}: {
  round: number;
  hands: number;
  done: boolean;
}) {
  return (
    <div
      className="route"
      role="img"
      aria-label={done ? "Last stop" : `Hand ${round} of ${hands}`}
    >
      <span className="route-label">
        {done ? "Last stop" : `Hand ${round} of ${hands}`}
      </span>
      <span className="route-line">
        {Array.from({ length: hands }, (_, index) => (
          <i
            key={`stop-${index + 1}`}
            data-state={
              done || index + 1 < round
                ? "past"
                : index + 1 === round
                  ? "here"
                  : "ahead"
            }
          />
        ))}
      </span>
    </div>
  );
}

export function BlackjackHud({
  room,
  playerId,
  act,
  disabled,
  scene,
}: {
  room: BlackjackRoomSnapshot;
  playerId: string;
  act: (intent: RoomAction) => void;
  disabled: boolean;
  scene: BlackjackScene;
}) {
  useSyncExternalStore(scene.subscribe, scene.snapshot);
  const live = room.blackjack;
  const view = scene.presentation.view;
  const { step } = scene.presentation;
  const [lastBet, setLastBet] = useState(10);
  const betFor = useRef(0);
  const host = room.hostId === playerId;
  const { canBet } = scene;

  // Your last bet is already on the circle when a hand opens.
  useEffect(() => {
    if (!canBet || !live || betFor.current === live.round) return;
    betFor.current = live.round;
    scene.setPending(lastBet);
  }, [canBet, live, lastBet, scene]);
  useEffect(() => {
    if (room.status !== "playing") betFor.current = 0;
  }, [room.status]);

  const settled = live?.phase === "round_over" && !step;
  const next = useEffectEvent(() => {
    if (host && settled && live && !room.debugAutoplay)
      act({ type: "blackjack_next_round", round: live.round });
  });
  useEffect(() => {
    if (!settled) return;
    // The train doesn't wait: the next hand opens by itself.
    const timer = window.setInterval(() => next(), 650);
    return () => window.clearInterval(timer);
  }, [settled]);

  const turn = live?.turn;
  const mine = !room.debugAutoplay && turn?.playerId === playerId && !step;
  const actions = mine ? (turn?.actions ?? []) : [];
  const wasMine = useRef(false);
  const ready = actions.length > 0;
  useEffect(() => {
    if (ready && !wasMine.current) sound.play("turn", 0.8);
    wasMine.current = ready;
  }, [ready]);

  function bet() {
    if (!canBet || !live || disabled) return;
    if (scene.pending < 1) {
      sound.refuse();
      return;
    }
    setLastBet(scene.pending);
    act({ type: "blackjack_bet", round: live.round, bet: scene.pending });
  }
  function play(action: BlackjackAction) {
    if (disabled || !turn || !actions.includes(action)) return;
    act({ type: "blackjack_act", turnId: turn.id, action });
  }
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.target instanceof HTMLInputElement ||
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    const key = event.key.toLowerCase();
    const focused = event.target instanceof HTMLButtonElement;
    if (canBet) {
      if (key === "arrowup") scene.setPending(scene.pending + 5);
      else if (key === "arrowdown") scene.setPending(scene.pending - 5);
      else if (key === "arrowright") scene.setPending(scene.pending + 1);
      else if (key === "arrowleft") scene.setPending(scene.pending - 1);
      else if (key === "backspace") scene.setPending(0);
      else if ((key === "enter" || key === " ") && !focused) bet();
      else return;
      event.preventDefault();
      return;
    }
    const action = (
      {
        h: "hit",
        s: "stand",
        d: "double",
        p: "split",
        " ": focused ? undefined : "hit",
      } as const
    )[key];
    if (action && actions.includes(action)) {
      event.preventDefault();
      play(action);
    }
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  if (!live || !view) return null;
  const me = view.players.find(({ id }) => id === playerId);
  const finished =
    room.status === "finished" && !step && view.phase === "finished";
  const activeName = room.players.find(
    ({ id }) => id === (view.turn?.playerId ?? view.bettingPlayerId),
  )?.nickname;
  const showing = !["clearing", "round_over", "finished"].includes(view.phase);

  let caption = "";
  if (canBet) caption = "Place your bet";
  else if (ready) caption = "Your move";
  else if (step?.kind === "deal") caption = "Dealing";
  else if (step?.kind === "shuffle") caption = "Shuffling the shoe";
  else if (view.phase === "dealer") caption = "The dealer plays";
  else if (view.phase === "results") caption = "Settling up";
  else if (view.turn?.playerId === playerId && !room.debugAutoplay)
    caption = "";
  else if (activeName && view.turn) caption = `${activeName} is thinking`;
  else if (activeName) caption = `${activeName} is betting`;

  return (
    <>
      <Route round={live.round} hands={room.hands} done={finished} />
      {(finished ? [] : view.players)
        .filter(({ id }) => id !== playerId)
        .map((player) => {
          const active =
            player.id === (view.turn?.playerId ?? view.bettingPlayerId);
          return (
            <Pin
              key={player.id}
              name={`seat:${player.id}`}
              className="plate-pin"
            >
              <div
                className="plate"
                data-active={active}
                data-first={place(view, player.id) === 1}
              >
                <strong>{player.nickname}</strong>
                <span className="chips" data-debt={player.chips < 0}>
                  {player.chips}
                </span>
              </div>
            </Pin>
          );
        })}
      {showing && view.dealer.length > 0 && (
        <Pin name="dealer" className="total-pin">
          <span className="total">{totalText(view.dealer)}</span>
        </Pin>
      )}
      {showing &&
        view.players.flatMap((player) =>
          player.hands.map((hand, index) => {
            if (!hand.cards.length) return null;
            const { total } = blackjackTotal(hand.cards);
            const key = `${player.id}:${index}`;
            const landing = step && step.kind === "deal";
            return (
              <Pin key={key} name={`hand:${key}`} className="total-pin">
                {!landing && (
                  <span
                    className="total"
                    data-own={player.id === playerId}
                    data-tone={
                      hand.outcome ?? (total > 21 ? "bust" : undefined)
                    }
                  >
                    {hand.outcome
                      ? total > 21
                        ? "Bust"
                        : results[hand.outcome]
                      : total > 21
                        ? "Bust"
                        : totalText(hand.cards)}
                  </span>
                )}
              </Pin>
            );
          }),
        )}
      {canBet &&
        tokens.map((value, index) => (
          <Pin key={value} name={`token:${value}`} className="token-pin">
            <button
              type="button"
              className="token"
              aria-label={`Add ${value}`}
              disabled={disabled}
              onPointerEnter={() => scene.hover(index + 1)}
              onPointerLeave={() => scene.hover(0)}
              onClick={() => scene.addToken(value)}
            >
              <span aria-hidden="true">{value}</span>
            </button>
          </Pin>
        ))}
      {canBet && (
        <Pin name="bet" className="bet-pin">
          <button
            type="button"
            className="circle"
            aria-label="Take the bet back"
            disabled={disabled || !scene.pending}
            onClick={() => scene.setPending(0)}
          />
          <output className="bet-amount" aria-label="Your bet">
            {scene.pending}
          </output>
        </Pin>
      )}
      {actions.includes("hit") && (
        <Pin name="mine" className="tap-pin">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="tap"
            onClick={() => play("hit")}
          />
        </Pin>
      )}
      {me && !finished && (
        <div className="purse" data-debt={me.chips < 0}>
          <Icon
            name={room.players.find(({ id }) => id === playerId)?.look ?? "fox"}
            size={24}
          />
          <span>
            <strong>{me.chips - (canBet ? scene.pending : 0)}</strong>
            <em>{ordinal(place(view, playerId))}</em>
          </span>
        </div>
      )}
      {!finished && (
        <section className="bar" aria-label="Your move">
          <p className="caption" role="status" data-loud={canBet || ready}>
            {caption}
            {ready && turn?.remainingMs != null && (
              <Countdown key={turn.id} ms={turn.remainingMs} />
            )}
          </p>
          <div className="bar-actions">
            {canBet && (
              <Button
                kind="go"
                disabled={disabled || !scene.pending}
                onClick={bet}
                hint="Enter"
              >
                Deal me in
              </Button>
            )}
            {ready &&
              (Object.keys(verbs) as BlackjackAction[]).map((action) =>
                actions.includes(action) ? (
                  <Button
                    key={action}
                    kind={
                      action === "hit"
                        ? "go"
                        : action === "stand"
                          ? "warm"
                          : "plain"
                    }
                    disabled={disabled}
                    hint={verbs[action].key}
                    onClick={() => play(action)}
                  >
                    {verbs[action].label}
                  </Button>
                ) : null,
              )}
          </div>
        </section>
      )}
      {finished && (
        <Terminus
          room={room}
          playerId={playerId}
          act={act}
          disabled={disabled}
          title={
            live.standings.some(
              (row) => row.playerId === playerId && row.place === 1,
            )
              ? "You win the ride"
              : `${live.players.find(({ id }) => id === live.standings[0]?.playerId)?.nickname ?? "Nobody"} wins`
          }
          rows={live.standings.map((row) => ({
            id: row.playerId,
            name:
              live.players.find(({ id }) => id === row.playerId)?.nickname ??
              "",
            score: `${row.chips}`,
            place: row.place,
          }))}
        />
      )}
      <p className="sr-only" aria-live="polite">
        {me?.hands.map(
          (hand, index) =>
            `Hand ${index + 1}: ${hand.cards.map((card) => `${card.rank} of ${card.suit}`).join(", ")}${hand.cards.length ? `, total ${blackjackTotal(hand.cards).total}` : ""}. `,
        )}
        {view.dealer.length > 0 &&
          `Dealer shows ${view.dealer.map((card) => (card ? `${card.rank} of ${card.suit}` : "a face-down card")).join(", ")}.`}
      </p>
    </>
  );
}

function Countdown({ ms }: { ms: number }) {
  const [left, setLeft] = useState(Math.ceil(ms / 1000));
  useEffect(() => {
    const ends = performance.now() + ms;
    const timer = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((ends - performance.now()) / 1000));
      setLeft((before) => {
        if (next !== before && next <= 5 && next > 0) sound.play("low-time");
        return next;
      });
    }, 200);
    return () => window.clearInterval(timer);
  }, [ms]);
  return <b className="countdown">{left}</b>;
}
