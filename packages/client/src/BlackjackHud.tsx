import {
  type BlackjackCard,
  type BlackjackDebugScenario,
  type BlackjackOutcome,
  type BlackjackRoomSnapshot,
  blackjackAutoplaySpeedSchema,
  blackjackBetStep,
  blackjackDebugScenarioSchema,
  blackjackMaxBet,
  blackjackMinBet,
  blackjackTotal,
  cpuPersonalityLabels,
} from "@tabletop-arcade/shared";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { cardSymbols } from "./cardSymbols";
import { sound } from "./sound";
import {
  type BlackjackControls,
  betShortcut,
  hitShortcut,
} from "./useBlackjackControls";
import type { RoomAction } from "./useRooms";

const outcomeLabels: Record<BlackjackOutcome, string> = {
  blackjack: "Blackjack",
  win: "Win",
  push: "Push",
  loss: "Loss",
};

const actionLabels = {
  hit: "Hit",
  stand: "Stand",
  double: "Double",
  split: "Split",
} as const;

const scenarioLabels: Record<BlackjackDebugScenario, string> = {
  split_hand: "Split hand",
  dealer_blackjack: "Dealer blackjack",
  final_hand: "Final hand",
};

function Cards({ cards }: { cards: (BlackjackCard | null)[] }) {
  return (
    <ul className="blackjack-cards" aria-label="Cards">
      {cards.map((card, index) => (
        <li
          // A six-deck shoe can deal identical cards to the same hand.
          // biome-ignore lint/suspicious/noArrayIndexKey: The card position is the display slot.
          key={index}
          aria-label={card ? `${card.rank} of ${card.suit}` : "Face-down card"}
          data-suit={card?.suit}
        >
          {card ? `${card.rank}${cardSymbols[card.suit]}` : "?"}
        </li>
      ))}
    </ul>
  );
}

function TurnClock({
  remainingMs,
  ownTurn,
}: {
  remainingMs: number;
  ownTurn: boolean;
}) {
  const [seconds, setSeconds] = useState(Math.ceil(remainingMs / 1_000));
  const warned = useRef(false);

  useEffect(() => {
    const endsAt = performance.now() + remainingMs;
    function tick() {
      setSeconds(Math.max(0, Math.ceil((endsAt - performance.now()) / 1_000)));
    }
    tick();
    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [remainingMs]);

  useEffect(() => {
    if (ownTurn && seconds <= 5 && !warned.current) {
      warned.current = true;
      sound.play("low-time");
    }
  }, [ownTurn, seconds]);

  return (
    <>
      <div className="blackjack-clock" data-urgent={seconds <= 5}>
        <span>Auto-stand in</span>
        <span role="timer" aria-label="Time to act">
          {seconds} s
        </span>
      </div>
      <span className="blackjack-clock-alert" aria-live="polite">
        {ownTurn && seconds <= 5 ? "Five seconds or less to act." : ""}
      </span>
    </>
  );
}

export function BlackjackHud({
  room,
  playerId,
  act,
  controls,
  disabled,
}: {
  room: BlackjackRoomSnapshot;
  playerId: string;
  act: (intent: RoomAction) => void;
  controls: BlackjackControls;
  disabled: boolean;
}) {
  const [showTableText, setShowTableText] = useState(false);
  const game = room.blackjack;
  const autoplay = room.debugAutoplay === true;
  const playerTurn =
    !autoplay && game?.turn && game.turn.playerId === playerId
      ? `${game.round}:${game.turn.handIndex}`
      : null;
  const turnReady = controls.actions.length > 0;
  const announced = useRef(turnReady ? playerTurn : null);

  useEffect(() => {
    if (playerTurn === null) announced.current = null;
    else if (turnReady && announced.current !== playerTurn) {
      announced.current = playerTurn;
      sound.play("turn");
    }
  }, [playerTurn, turnReady]);

  if (!game) return null;

  const { dealer, phase, players, round, standings, turn } = game;
  const pendingPlayers = room.players.filter(
    (seat) => !players.some(({ id }) => id === seat.id),
  );
  const activePlayer = players.find(({ id }) => id === turn?.playerId);
  const cpuBettor = players.find(({ id }) => id === game.bettingPlayerId);
  const ownTurn = turn?.playerId === playerId;
  const { actions, betForm, canBet, play, submitBet } = controls;
  const canHit = actions.includes("hit");
  const dealerShowing = dealer.includes(null);
  const dealerTotal = blackjackTotal(
    dealer.filter((card) => card !== null),
  ).total;

  return (
    <section className="blackjack-hud" aria-labelledby="blackjack-hand-heading">
      <div className="blackjack-controls">
        <div className="blackjack-status">
          <div>
            <h2 id="blackjack-hand-heading">
              Hand {round} of {room.hands}
            </h2>
            <p
              className="blackjack-message blackjack-phase"
              data-playing={phase === "playing"}
              aria-live="polite"
            >
              {phase === "betting" &&
                (canBet
                  ? "Place your bet."
                  : cpuBettor
                    ? cpuBettor.id === playerId
                      ? "CPU betting for your seat"
                      : `${cpuBettor.nickname} is betting…`
                    : "Waiting for bets…")}
              {phase === "playing" &&
                (ownTurn
                  ? autoplay
                    ? "CPU playing your seat"
                    : "Your turn"
                  : `${activePlayer?.nickname}’s turn`)}
              {phase === "dealer" && "Dealer’s turn"}
              {(phase === "results" ||
                phase === "clearing" ||
                phase === "round_over") &&
                "Hand complete"}
              {phase === "finished" && "Game complete"}
            </p>
          </div>
          {turn && turn.remainingMs !== null && (
            <TurnClock
              key={turn.id}
              remainingMs={turn.remainingMs}
              ownTurn={ownTurn}
            />
          )}
        </div>
        {canBet && (
          <form
            className="room-form blackjack-bet"
            ref={betForm}
            onSubmit={submitBet}
          >
            <label>
              Bet (chips)
              <input
                type="number"
                inputMode="numeric"
                name="bet"
                min={blackjackMinBet}
                max={blackjackMaxBet}
                step={blackjackBetStep}
                defaultValue={10}
                required
                disabled={disabled}
              />
            </label>
            <button
              className="room-button primary"
              type="submit"
              disabled={disabled}
              aria-keyshortcuts={betShortcut}
            >
              Place bet
            </button>
          </form>
        )}
        {actions.length > 0 && (
          <div className="blackjack-actions">
            {actions.map((action) => (
              <button
                key={action}
                className={
                  action === "hit" ? "room-button primary" : "room-button"
                }
                type="button"
                disabled={disabled}
                aria-keyshortcuts={action === "hit" ? hitShortcut : undefined}
                onClick={() => play(action)}
              >
                {actionLabels[action]}
              </button>
            ))}
          </div>
        )}
        {phase === "round_over" &&
          !autoplay &&
          (room.hostId === playerId ? (
            <button
              className="room-button primary blackjack-next"
              type="button"
              disabled={disabled}
              onClick={() => act({ type: "blackjack_next_round", round })}
            >
              Next hand
            </button>
          ) : (
            <p className="blackjack-message">
              Waiting for the host to start the next hand…
            </p>
          ))}
        <div className="blackjack-control-footer">
          <button
            className="blackjack-table-toggle room-button compact"
            type="button"
            aria-controls="blackjack-table-text"
            aria-pressed={showTableText}
            onClick={() => setShowTableText(!showTableText)}
          >
            Table text
          </button>
          {(canBet || canHit) && (
            <span className="blackjack-control-hint" aria-hidden="true">
              <span className="blackjack-scene-hint">
                {canBet ? "Bet with your chips" : "Hit with your cards"}
              </span>
              <kbd>{canBet ? betShortcut : hitShortcut}</kbd>
            </span>
          )}
        </div>
      </div>
      <section
        className="blackjack-details"
        id="blackjack-table-text"
        data-visible={showTableText}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard players need to scroll through the cards.
        tabIndex={0}
        aria-label="Table details"
      >
        {standings.length > 0 && (
          <section
            className="blackjack-results"
            aria-labelledby="standings-heading"
          >
            <h3 id="standings-heading">Final standings</h3>
            <ol className="blackjack-standings">
              {standings.map(({ playerId: id, place, chips }) => (
                <li key={id} value={place} data-winner={place === 1}>
                  <div>
                    <span>
                      {players.find((player) => player.id === id)?.nickname}
                    </span>
                    <strong>{chips} chips</strong>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
        {dealer.length > 0 && (
          <section className="blackjack-dealer" aria-label="Dealer">
            <h3>
              Dealer · {dealerTotal}
              {dealerShowing && " showing"}
            </h3>
            <Cards cards={dealer} />
          </section>
        )}
        <ul className="seat-list blackjack-seats" aria-label="Player hands">
          {players.map(({ id, nickname, chips, hands }) => {
            const seat = room.players.find((player) => player.id === id);
            return (
              <li key={id}>
                <div className="blackjack-seat-heading">
                  <strong className="seat-name">
                    {nickname}
                    {id === playerId && (
                      <span className="seat-you"> (you)</span>
                    )}
                  </strong>
                  <span>{chips} chips</span>
                </div>
                {seat?.kind === "cpu" && (
                  <span className="seat-personality">
                    {cpuPersonalityLabels[seat.personality]}
                  </span>
                )}
                {seat?.kind === "human" && !seat.connected && (
                  <span className="seat-away">Reconnecting…</span>
                )}
                {hands.map(({ cards, bet, outcome }, index) => (
                  <div
                    className="blackjack-hand"
                    aria-current={
                      (turn?.playerId === id && turn.handIndex === index) ||
                      undefined
                    }
                    // biome-ignore lint/suspicious/noArrayIndexKey: Hands are displayed in seat order.
                    key={index}
                  >
                    <span>
                      {bet} bet
                      {cards.length > 0 &&
                        ` · ${blackjackTotal(cards).total} total`}
                      {outcome && ` · ${outcomeLabels[outcome]}`}
                    </span>
                    {cards.length > 0 && <Cards cards={cards} />}
                  </div>
                ))}
              </li>
            );
          })}
          {pendingPlayers.map((seat) => (
            <li key={seat.id}>
              <div className="blackjack-seat-heading">
                <strong className="seat-name">
                  {seat.nickname}
                  {seat.id === playerId && (
                    <span className="seat-you"> (you)</span>
                  )}
                </strong>
                <span>
                  {round < room.hands
                    ? "Joins next hand"
                    : "Joins when a scenario loads"}
                </span>
              </div>
              {seat.kind === "human" && !seat.connected && (
                <span className="seat-away">Reconnecting…</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}

export function BlackjackDebugControls({
  room,
  act,
  disabled,
}: {
  room: BlackjackRoomSnapshot;
  act: (intent: RoomAction) => void;
  disabled: boolean;
}) {
  const autoplay = room.debugAutoplay === true;

  function loadScenario(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const scenario = blackjackDebugScenarioSchema.safeParse(
      new FormData(event.currentTarget).get("scenario"),
    );
    if (disabled || !scenario.success) return;
    act({ type: "load_debug_blackjack_scenario", scenario: scenario.data });
  }

  return (
    <>
      <form className="room-form debug-scenario" onSubmit={loadScenario}>
        <label>
          Scenario
          <select name="scenario" disabled={disabled}>
            {blackjackDebugScenarioSchema.options.map((scenario) => (
              <option key={scenario} value={scenario}>
                {scenarioLabels[scenario]}
              </option>
            ))}
          </select>
        </label>
        <button
          className="room-button compact"
          type="submit"
          disabled={disabled}
          aria-describedby="scenario-help"
        >
          Load scenario
        </button>
      </form>
      <p id="scenario-help" className="blackjack-message">
        Loading a scenario resets the game and chips.
      </p>
      {room.blackjack?.phase !== "finished" && (
        <div className="room-form debug-scenario">
          <label>
            Auto-play speed
            <select
              value={room.debugAutoplaySpeed ?? "normal"}
              disabled={disabled}
              onChange={(event) => {
                const speed = blackjackAutoplaySpeedSchema.parse(
                  event.currentTarget.value,
                );
                act({ type: "set_debug_autoplay", enabled: autoplay, speed });
              }}
            >
              <option value="normal">Normal</option>
              <option value="fast">Fast</option>
            </select>
          </label>
          <button
            className={
              autoplay ? "room-button compact primary" : "room-button compact"
            }
            type="button"
            aria-pressed={autoplay}
            disabled={disabled}
            onClick={() =>
              act({ type: "set_debug_autoplay", enabled: !autoplay })
            }
          >
            All-CPU auto-play
          </button>
        </div>
      )}
    </>
  );
}
