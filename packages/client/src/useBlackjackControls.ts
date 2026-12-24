import type {
  BlackjackAction,
  BlackjackRoomSnapshot,
} from "@tabletop-arcade/shared";
import { type FormEvent, useEffect, useEffectEvent, useRef } from "react";
import type { RoomAction } from "./useRooms";

export const betShortcut = "Alt+Shift+B";
export const hitShortcut = "Alt+Shift+H";

export function useBlackjackControls(
  room: BlackjackRoomSnapshot | undefined,
  playerId: string | undefined,
  disabled: boolean,
  act: (intent: RoomAction) => void,
) {
  const betForm = useRef<HTMLFormElement>(null);
  const game = room?.blackjack;
  const autoplay = room?.debugAutoplay === true;
  const turn = game?.turn;
  const canBet =
    !autoplay &&
    game?.phase === "betting" &&
    game.players.find(({ id }) => id === playerId)?.hands.length === 0;
  const actions =
    !autoplay && turn && turn.playerId === playerId ? turn.actions : [];

  function submitBet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !canBet || !game) return;
    const bet = Number(new FormData(event.currentTarget).get("bet"));
    act({ type: "blackjack_bet", round: game.round, bet });
  }

  function play(action: BlackjackAction) {
    if (disabled || !turn || !actions.includes(action)) return;
    act({ type: "blackjack_act", turnId: turn.id, action });
  }

  const onBet =
    canBet && !disabled ? () => betForm.current?.requestSubmit() : undefined;
  const onHit =
    !disabled && actions.includes("hit") ? () => play("hit") : undefined;
  const keyboardAction = useEffectEvent((event: KeyboardEvent) => {
    if (
      !event.defaultPrevented &&
      !event.repeat &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey &&
      !event.metaKey &&
      !event.isComposing &&
      !(event.target instanceof HTMLInputElement) &&
      !document.querySelector(".room-popover:popover-open")
    ) {
      const choice = actions.find(
        (a) => (a === "split" ? "p" : a[0]) === event.key.toLowerCase(),
      );
      if (choice) {
        event.preventDefault();
        play(choice);
        return;
      }
    }
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.isComposing ||
      !event.altKey ||
      !event.shiftKey ||
      event.ctrlKey ||
      event.metaKey ||
      document.querySelector(".room-popover:popover-open")
    )
      return;
    const key = event.key.toLowerCase();
    const action = key === "b" ? onBet : key === "h" ? onHit : undefined;
    if (action) {
      event.preventDefault();
      action();
    }
  });

  const hasGame = !!game;
  useEffect(() => {
    if (!hasGame) return;
    const onKeyDown = (event: KeyboardEvent) => keyboardAction(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasGame]);

  return { actions, betForm, canBet, onBet, onHit, play, submitBet };
}

export type BlackjackControls = ReturnType<typeof useBlackjackControls>;
