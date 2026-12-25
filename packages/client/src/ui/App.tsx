import { debugPath, type Emote } from "@tabletop-arcade/shared";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Vector2 } from "three";
import { BlackjackScene } from "../scenes/BlackjackScene";
import { HockeyScene } from "../scenes/HockeyScene";
import { HomeScene } from "../scenes/HomeScene";
import { PoolScene } from "../scenes/PoolScene";
import { type Pointer, Theatre } from "../scenes/Theatre";
import { enableSoundOnClick } from "../sound";
import { useRooms } from "../useRooms";
import { BlackjackHud } from "./BlackjackHud";
import { Boarding, Toolbar } from "./Carriage";
import { DebugDesk } from "./Debug";
import { HockeyHud } from "./HockeyHud";
import { drawIcons } from "./icons";
import { TheatreContext } from "./kit";
import { Platform } from "./Platform";
import { PoolHud } from "./PoolHud";

type AnyScene = HomeScene | BlackjackScene | PoolScene | HockeyScene;
const isCarriage = (
  scene?: AnyScene,
): scene is BlackjackScene | PoolScene | HockeyScene =>
  !!scene && scene.name !== "home";

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [theatre, setTheatre] = useState<Theatre>();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState("");
  const [scene, setScene] = useState<AnyScene>();
  const { pathname } = window.location;
  const debug = pathname === debugPath || pathname === `${debugPath}/`;

  const live = useRef<AnyScene>(undefined);
  live.current = scene;
  const onEmote = useCallback((id: string, emote: Emote) => {
    if (isCarriage(live.current)) live.current.emote(id, emote);
  }, []);
  const rooms = useRooms(debug, onEmote);
  const { act, busy, connection, membership, notice, restoring } = rooms;
  const disabled = connection !== "connected" || busy;
  const room = membership?.room;
  const playerId = membership?.playerId ?? "";

  // One canvas and one stage for the whole visit.
  useLayoutEffect(() => {
    if (!canvas.current) return;
    let made: Theatre;
    try {
      made = new Theatre(canvas.current);
    } catch {
      setFailed(
        "This browser can’t draw 3D graphics, and the train won’t run without them.",
      );
      return;
    }
    let open = true;
    made
      .load()
      .then(() => {
        if (!open) return;
        drawIcons(made.sheets);
        setReady(true);
        made.start();
      })
      .catch(() =>
        setFailed(
          "Some of the artwork didn’t load. Reload the page to try again.",
        ),
      );
    setTheatre(made);
    if (new URLSearchParams(window.location.search).has("inspect"))
      Object.assign(window, { theatre: made });
    return () => {
      open = false;
      made.dispose();
      setTheatre(undefined);
      setReady(false);
    };
  }, []);

  // A clicked button lets go of the keyboard, so that Space and Enter go back
  // to the game. Tabbing to a button still works as usual.
  useEffect(() => {
    const release = (event: MouseEvent) => {
      if (
        event.detail > 0 &&
        document.activeElement instanceof HTMLButtonElement
      )
        document.activeElement.blur();
    };
    window.addEventListener("click", release);
    return () => window.removeEventListener("click", release);
  }, []);

  useEffect(() => {
    document.addEventListener("click", enableSoundOnClick, true);
    document.addEventListener("keydown", enableSoundOnClick, true);
    return () => {
      document.removeEventListener("click", enableSoundOnClick, true);
      document.removeEventListener("keydown", enableSoundOnClick, true);
    };
  }, []);

  // Change scene when the player boards, leaves or changes carriage.
  const place = room
    ? `${room.game}:${room.code}`
    : restoring
      ? "waiting"
      : "home";
  const first = useRef(true);
  useEffect(() => {
    if (!theatre || !ready || place === "waiting") return;
    let next: AnyScene;
    if (!room) next = new HomeScene(theatre);
    else if (room.game === "blackjack")
      next = new BlackjackScene(theatre, room, playerId);
    else if (room.game === "pool")
      next = new PoolScene(theatre, room, playerId);
    else next = new HockeyScene(theatre, room, playerId);
    theatre.show(() => {
      // The controls change with the picture, once the steam has covered it.
      setScene(next);
      return next;
    }, first.current);
    first.current = false;
  }, [theatre, ready, place]);

  // Hand every update to the scene.
  useEffect(() => {
    if (!room || !scene || scene.name !== room.game) return;
    if (scene instanceof BlackjackScene && room.game === "blackjack") {
      scene.setRoom(room, playerId);
      scene.setUpdates(room.blackjack ? (membership?.blackjack ?? null) : null);
    } else if (scene instanceof PoolScene && room.game === "pool") {
      scene.localTime = rooms.localTimeForServerTime;
      scene.setRoom(room, playerId);
    } else if (scene instanceof HockeyScene && room.game === "air_hockey") {
      scene.updates = room.airHockey
        ? (membership?.airHockey ?? undefined)
        : undefined;
      scene.onMove = rooms.moveMallet;
      scene.setRoom(room, playerId);
    }
  }, [
    room,
    scene,
    playerId,
    membership,
    rooms.localTimeForServerTime,
    rooms.moveMallet,
  ]);

  // Pointer and keys go to the scene unless a control has them.
  useEffect(() => {
    if (!theatre) return;
    const ndc = new Vector2();
    const send = (
      kind: Pointer["kind"],
      event: MouseEvent,
      dx: number,
      dy: number,
    ) => {
      const { clientWidth: w, clientHeight: h } = theatre.canvas;
      ndc.set((event.clientX / w) * 2 - 1, 1 - (event.clientY / h) * 2);
      const target = event.target;
      const onTable =
        target instanceof Element &&
        (target === theatre.canvas ||
          !target.closest(
            "button, input, select, label, a, .panel, .ticket, .terminus, .stub, .cue-desk",
          ));
      theatre.scene?.pointer?.({
        kind,
        x: event.clientX,
        y: event.clientY,
        dx,
        dy,
        ndc,
        button: event.button,
        buttons: event.buttons,
        onTable,
      });
    };
    const move = (event: PointerEvent) =>
      send("move", event, event.movementX, event.movementY);
    const down = (event: PointerEvent) => send("down", event, 0, 0);
    const up = (event: PointerEvent) => send("up", event, 0, 0);
    const cancel = (event: PointerEvent) => send("cancel", event, 0, 0);
    const wheel = (event: WheelEvent) =>
      send("wheel", event, event.deltaX, event.deltaY);
    const menu = (event: Event) => event.preventDefault();
    const key = (event: KeyboardEvent) => {
      const target = event.target;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (target instanceof HTMLInputElement && target.type !== "range") return;
      if (target instanceof HTMLSelectElement) return;
      if (
        target instanceof HTMLButtonElement &&
        (event.key === " " || event.key === "Enter")
      )
        return;
      if (theatre.scene?.name !== "home") theatre.scene?.key?.(event);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("keydown", key);
    theatre.canvas.addEventListener("contextmenu", menu);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
      theatre.canvas.removeEventListener("contextmenu", menu);
    };
  }, [theatre]);

  const send = useCallback(
    (intent: Parameters<typeof act>[0]) => void act(intent),
    [act],
  );

  return (
    <div className="world" data-scene={scene?.name}>
      <canvas ref={canvas} />
      {theatre && ready && (
        <TheatreContext value={theatre}>
          <div className="hud">
            {!room &&
              !restoring &&
              scene?.name === "home" &&
              (debug && !rooms.invite ? (
                <DebugDesk act={send} disabled={disabled} notice={notice} />
              ) : (
                <Platform
                  act={send}
                  disabled={disabled}
                  notice={notice}
                  rooms={rooms.rooms}
                  browserError={rooms.browserError}
                  invite={rooms.invite}
                  scene={scene}
                  connected={connection === "connected"}
                />
              ))}
            {room && isCarriage(scene) && scene.name === room.game && (
              <main className="carriage" key={room.code}>
                <h1 className="sr-only">{room.name}</h1>
                <Toolbar
                  room={room}
                  act={send}
                  emote={rooms.emote}
                  disabled={disabled}
                />
                {room.status === "waiting" && (
                  <Boarding
                    room={room}
                    playerId={playerId}
                    act={send}
                    disabled={disabled}
                    notice={notice}
                  />
                )}
                {room.status !== "waiting" &&
                  room.game === "blackjack" &&
                  scene instanceof BlackjackScene && (
                    <BlackjackHud
                      room={room}
                      playerId={playerId}
                      act={send}
                      disabled={disabled}
                      scene={scene}
                    />
                  )}
                {room.status !== "waiting" &&
                  room.game === "pool" &&
                  scene instanceof PoolScene && (
                    <PoolHud
                      room={room}
                      playerId={playerId}
                      act={send}
                      disabled={disabled}
                      scene={scene}
                      sendAim={
                        connection === "connected"
                          ? rooms.sendPoolAim
                          : undefined
                      }
                    />
                  )}
                {room.status !== "waiting" &&
                  room.game === "air_hockey" &&
                  scene instanceof HockeyScene && (
                    <HockeyHud
                      room={room}
                      playerId={playerId}
                      act={send}
                      disabled={disabled}
                      scene={scene}
                    />
                  )}
                {connection !== "connected" && (
                  <p className="wire-down" role="status">
                    Reconnecting…
                  </p>
                )}
              </main>
            )}
          </div>
        </TheatreContext>
      )}
      {(!ready || (!scene && !failed)) && (
        <div className="loading" role={failed ? "alert" : "status"}>
          <strong>Tabletop Arcade</strong>
          <span>
            {failed || (restoring ? "Finding your seat" : "Getting up steam")}
          </span>
          {!failed && (
            <i aria-hidden="true">
              <b />
              <b />
              <b />
              <b />
              <b />
            </i>
          )}
        </div>
      )}
    </div>
  );
}
