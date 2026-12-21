import { clientMessageSchema } from "@tabletop-arcade/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connectArcade } from "./transport";

const sockets: TestSocket[] = [];

class TestSocket extends EventTarget {
  static readonly OPEN = 1;
  readyState = 0;
  sent: unknown[] = [];

  constructor() {
    super();
    sockets.push(this);
  }

  open() {
    this.readyState = TestSocket.OPEN;
    this.dispatchEvent(new Event("open"));
  }

  close() {
    this.readyState = 3;
    this.dispatchEvent(new Event("close"));
  }

  send(frame: string) {
    this.sent.push(clientMessageSchema.parse(JSON.parse(frame)));
  }

  receive(reply: unknown) {
    this.dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify(reply) }),
    );
  }
}

const url = new URL("ws://localhost/ws");

function socketAt(index: number) {
  const socket = sockets[index];
  if (!socket) throw new Error(`Socket ${index} was not opened`);
  return socket;
}

describe("browser transport", () => {
  beforeEach(() => {
    sockets.length = 0;
    vi.useFakeTimers();
    vi.stubGlobal("WebSocket", TestSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("waits for a valid matching reply and sends periodic heartbeats", () => {
    const status = vi.fn();
    const connection = connectArcade(url, status);
    vi.advanceTimersByTime(0);
    const socket = socketAt(0);
    socket.open();
    expect(socket.sent).toEqual([{ type: "heartbeat", requestId: 1 }]);

    socket.receive({ type: "heartbeat_ack", requestId: "1", serverTime: 100 });
    socket.receive({ type: "heartbeat_ack", requestId: 42, serverTime: 100 });
    socket.receive({
      type: "heartbeat_ack",
      requestId: 1,
      serverTime: 100,
      extra: true,
    });
    socket.receive({ type: "error", requestId: 1, code: "invalid_message" });
    expect(status).not.toHaveBeenCalled();

    socket.receive({ type: "heartbeat_ack", requestId: 1, serverTime: 100 });
    expect(status).toHaveBeenCalledWith("connected");
    vi.advanceTimersByTime(14_999);
    expect(socket.sent).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(socket.sent.at(-1)).toEqual({ type: "heartbeat", requestId: 2 });

    connection.close();
    vi.advanceTimersByTime(60_000);
    expect(socket.readyState).toBe(3);
    expect(sockets).toHaveLength(1);
  });

  it("retries a connection that never opens and a heartbeat that gets no reply", () => {
    const status = vi.fn();
    const connection = connectArcade(url, status);
    vi.advanceTimersByTime(10_000);
    expect(socketAt(0).readyState).toBe(3);
    expect(status).toHaveBeenLastCalledWith("reconnecting");

    vi.advanceTimersByTime(1_000);
    const second = socketAt(1);
    second.open();
    vi.advanceTimersByTime(10_000);
    expect(second.readyState).toBe(3);
    vi.advanceTimersByTime(1_999);
    expect(sockets).toHaveLength(2);
    vi.advanceTimersByTime(1);
    const third = socketAt(2);
    third.open();
    second.receive({ type: "heartbeat_ack", requestId: 2, serverTime: 100 });
    expect(status).toHaveBeenLastCalledWith("reconnecting");
    third.receive({ type: "heartbeat_ack", requestId: 2, serverTime: 100 });
    expect(status).toHaveBeenLastCalledWith("connected");
    connection.close();
  });

  it("maps server deadlines using a low-latency heartbeat from the current connection", () => {
    const connection = connectArcade(url, vi.fn());
    vi.advanceTimersByTime(0);
    const first = socketAt(0);
    first.open();
    vi.advanceTimersByTime(40);
    first.receive({ type: "heartbeat_ack", requestId: 1, serverTime: 5020 });
    expect(connection.localTimeForServerTime(6000)).toBe(1000);

    vi.advanceTimersByTime(15_000 + 280);
    first.receive({ type: "heartbeat_ack", requestId: 2, serverTime: 20_275 });
    expect(connection.localTimeForServerTime(6000)).toBe(1000);

    first.close();
    vi.advanceTimersByTime(1000);
    const second = socketAt(1);
    second.open();
    const sent = performance.now();
    vi.advanceTimersByTime(10);
    second.receive({ type: "heartbeat_ack", requestId: 3, serverTime: 105 });
    expect(connection.localTimeForServerTime(200)).toBe(sent + 100);
    connection.close();
  });

  it("caps reconnect backoff and resets it after a successful heartbeat", () => {
    const connection = connectArcade(url, vi.fn());
    vi.advanceTimersByTime(0);

    const delays = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000];
    for (const [index, delay] of delays.entries()) {
      socketAt(index).close();
      vi.advanceTimersByTime(delay - 1);
      expect(sockets).toHaveLength(index + 1);
      vi.advanceTimersByTime(1);
      expect(sockets).toHaveLength(index + 2);
    }

    const connected = socketAt(delays.length);
    connected.open();
    connected.receive({ type: "heartbeat_ack", requestId: 1, serverTime: 100 });
    connected.close();
    vi.advanceTimersByTime(1_000);
    expect(sockets).toHaveLength(delays.length + 2);
    connection.close();
  });

  it("cancels an initial connection or scheduled retry when stopped", () => {
    connectArcade(url, vi.fn()).close();
    vi.advanceTimersByTime(0);
    expect(sockets).toHaveLength(0);

    const connection = connectArcade(url, vi.fn());
    vi.advanceTimersByTime(0);
    socketAt(0).close();
    connection.close();
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
  });

  it("matches room replies independently of heartbeats and pushes directory updates", async () => {
    const push = vi.fn();
    const connection = connectArcade(url, vi.fn(), push);
    vi.advanceTimersByTime(0);
    const socket = socketAt(0);
    socket.open();
    await expect(connection.request({ type: "list_rooms" })).rejects.toThrow(
      "Reconnect",
    );
    socket.receive({ type: "heartbeat_ack", requestId: 1, serverTime: 100 });

    const listing = connection.request({ type: "list_rooms" });
    const leaving = connection.request({ type: "leave_room" });
    expect(socket.sent.slice(1)).toEqual([
      { type: "list_rooms", requestId: 2 },
      { type: "leave_room", requestId: 3 },
    ]);
    socket.receive({ type: "rooms_listed", requestId: null, rooms: [] });
    expect(push).toHaveBeenCalledWith({
      type: "rooms_listed",
      requestId: null,
      rooms: [],
    });
    socket.receive({ type: "room_left", requestId: 3 });
    socket.receive({ type: "rooms_listed", requestId: 2, rooms: [] });
    await expect(leaving).resolves.toEqual({ type: "room_left", requestId: 3 });
    await expect(listing).resolves.toEqual({
      type: "rooms_listed",
      requestId: 2,
      rooms: [],
    });
    connection.close();
  });

  it("rejects a timed-out room request and clears pending work if the socket closes", async () => {
    const connection = connectArcade(url, vi.fn());
    vi.advanceTimersByTime(0);
    const socket = socketAt(0);
    socket.open();
    socket.receive({ type: "heartbeat_ack", requestId: 1, serverTime: 100 });
    const timeout = expect(
      connection.request({ type: "list_rooms" }),
    ).rejects.toThrow("too long");
    vi.advanceTimersByTime(10_000);
    await timeout;

    const disconnect = expect(
      connection.request({ type: "leave_room" }),
    ).rejects.toThrow("closed");
    socket.close();
    await disconnect;
    connection.close();
  });
});
