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
    const stop = connectArcade(url, status);
    vi.advanceTimersByTime(0);
    const socket = socketAt(0);
    socket.open();
    expect(socket.sent).toEqual([{ type: "heartbeat", requestId: 1 }]);

    socket.receive({ type: "heartbeat_ack", requestId: "1" });
    socket.receive({ type: "heartbeat_ack", requestId: 42 });
    socket.receive({ type: "heartbeat_ack", requestId: 1, extra: true });
    socket.receive({ type: "error", requestId: 1, code: "invalid_message" });
    expect(status).not.toHaveBeenCalled();

    socket.receive({ type: "heartbeat_ack", requestId: 1 });
    expect(status).toHaveBeenCalledWith("connected");
    vi.advanceTimersByTime(14_999);
    expect(socket.sent).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(socket.sent.at(-1)).toEqual({ type: "heartbeat", requestId: 2 });

    stop();
    vi.advanceTimersByTime(60_000);
    expect(socket.readyState).toBe(3);
    expect(sockets).toHaveLength(1);
  });

  it("retries a connection that never opens and a heartbeat that gets no reply", () => {
    const status = vi.fn();
    const stop = connectArcade(url, status);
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
    second.receive({ type: "heartbeat_ack", requestId: 2 });
    expect(status).toHaveBeenLastCalledWith("reconnecting");
    third.receive({ type: "heartbeat_ack", requestId: 2 });
    expect(status).toHaveBeenLastCalledWith("connected");
    stop();
  });

  it("caps reconnect backoff and resets it after a successful heartbeat", () => {
    const stop = connectArcade(url, vi.fn());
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
    connected.receive({ type: "heartbeat_ack", requestId: 1 });
    connected.close();
    vi.advanceTimersByTime(1_000);
    expect(sockets).toHaveLength(delays.length + 2);
    stop();
  });

  it("cancels an initial connection or scheduled retry when stopped", () => {
    connectArcade(url, vi.fn())();
    vi.advanceTimersByTime(0);
    expect(sockets).toHaveLength(0);

    const stop = connectArcade(url, vi.fn());
    vi.advanceTimersByTime(0);
    socketAt(0).close();
    stop();
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
  });
});
