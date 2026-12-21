import {
  type ClientMessage,
  clientMessageSchema,
  decodeWebSocketJson,
  type ServerMessage,
  serverMessageSchema,
} from "@tabletop-arcade/shared";

const HEARTBEAT_INTERVAL = 15_000;
const CONNECTION_TIMEOUT = 10_000;
const INITIAL_RECONNECT_DELAY = 1_000;
const MAX_RECONNECT_DELAY = 30_000;

export type ConnectionStatus = "connecting" | "connected" | "reconnecting";

type RequestBody<Message = ClientMessage> = Message extends {
  requestId: number;
}
  ? Omit<Message, "requestId">
  : never;
export type RoomIntent = Exclude<RequestBody, { type: "heartbeat" }>;

export function connectArcade(
  url: URL,
  onStatus: (status: ConnectionStatus) => void,
  onPush?: (message: ServerMessage) => void,
) {
  let socket: WebSocket | undefined;
  let timer: ReturnType<typeof setTimeout>;
  let reconnectDelay = INITIAL_RECONNECT_DELAY;
  let requestId = 0;
  let ready = false;
  let serverOffset = 0;
  const pending = new Map<
    number,
    {
      resolve: (message: ServerMessage) => void;
      reject: (error: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();

  function schedule(callback: () => void, delay: number) {
    clearTimeout(timer);
    timer = setTimeout(callback, delay);
  }

  function closeSocket() {
    ready = false;
    const connection = socket;
    socket = undefined;
    connection?.close();
    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(
        new Error("The connection closed before the server replied."),
      );
    }
    pending.clear();
  }

  function connect() {
    const connection = new WebSocket(url);
    socket = connection;
    let pendingHeartbeat: { requestId: number; sentAt: number } | undefined;
    let clockSample: { roundTrip: number; receivedAt: number } | undefined;

    function reconnect() {
      if (socket !== connection) return;

      closeSocket();
      schedule(connect, reconnectDelay);
      reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY);
      onStatus("reconnecting");
    }

    function sendHeartbeat() {
      if (connection.readyState !== WebSocket.OPEN) {
        reconnect();
        return;
      }

      const message: ClientMessage = {
        type: "heartbeat",
        requestId: ++requestId,
      };
      pendingHeartbeat = {
        requestId: message.requestId,
        sentAt: performance.now(),
      };
      connection.send(JSON.stringify(clientMessageSchema.parse(message)));
      schedule(reconnect, CONNECTION_TIMEOUT);
    }

    connection.addEventListener("open", () => {
      if (socket === connection) sendHeartbeat();
    });
    connection.addEventListener("message", ({ data }) => {
      if (socket !== connection) return;
      const receivedAt = performance.now();

      const reply = serverMessageSchema.safeParse(decodeWebSocketJson(data));
      if (!reply.success) return;

      const message = reply.data;
      if (message.type === "heartbeat_ack") {
        if (message.requestId !== pendingHeartbeat?.requestId) return;

        const roundTrip = receivedAt - pendingHeartbeat.sentAt;
        // Prefer low-latency samples, with periodic refresh to account for drift.
        if (
          !clockSample ||
          roundTrip <= clockSample.roundTrip + 2 ||
          receivedAt - clockSample.receivedAt >= 4 * HEARTBEAT_INTERVAL
        ) {
          serverOffset = message.serverTime - (receivedAt - roundTrip / 2);
          clockSample = { roundTrip, receivedAt };
        }
        pendingHeartbeat = undefined;
        reconnectDelay = INITIAL_RECONNECT_DELAY;
        schedule(sendHeartbeat, HEARTBEAT_INTERVAL);
        if (!ready) {
          ready = true;
          onStatus("connected");
        }
      } else if (message.requestId === null) {
        onPush?.(message);
      } else {
        const request = pending.get(message.requestId);
        if (!request) return;

        pending.delete(message.requestId);
        clearTimeout(request.timer);
        request.resolve(message);
      }
    });
    connection.addEventListener("close", reconnect);
    schedule(reconnect, CONNECTION_TIMEOUT);
  }

  // The initial effect can be cleaned up before opening a socket in React Strict Mode.
  schedule(connect, 0);

  return {
    localTimeForServerTime(serverTime: number) {
      return serverTime - serverOffset;
    },
    async request(intent: RoomIntent) {
      const connection = socket;
      if (!ready || connection?.readyState !== WebSocket.OPEN) {
        throw new Error("Reconnect before trying again.");
      }

      const id = ++requestId;
      const message = clientMessageSchema.parse({ ...intent, requestId: id });
      connection.send(JSON.stringify(message));

      return new Promise<ServerMessage>((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error("The server took too long to reply."));
        }, CONNECTION_TIMEOUT);
        pending.set(id, { resolve, reject, timer });
      });
    },
    close() {
      clearTimeout(timer);
      closeSocket();
    },
  };
}
