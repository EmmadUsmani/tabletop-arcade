import {
  type ClientMessage,
  clientMessageSchema,
  decodeWebSocketJson,
  serverMessageSchema,
} from "@tabletop-arcade/shared";

const HEARTBEAT_INTERVAL = 15_000;
const CONNECTION_TIMEOUT = 10_000;
const INITIAL_RECONNECT_DELAY = 1_000;
const MAX_RECONNECT_DELAY = 30_000;

export type ConnectionStatus = "connecting" | "connected" | "reconnecting";

export function connectArcade(
  url: URL,
  onStatus: (status: ConnectionStatus) => void,
): () => void {
  let socket: WebSocket | undefined;
  let timer: ReturnType<typeof setTimeout>;
  let reconnectDelay = INITIAL_RECONNECT_DELAY;
  let requestId = 0;

  function schedule(callback: () => void, delay: number) {
    clearTimeout(timer);
    timer = setTimeout(callback, delay);
  }

  function connect() {
    const connection = new WebSocket(url);
    socket = connection;
    let pendingHeartbeat: number | undefined;

    function reconnect() {
      if (socket !== connection) return;

      socket = undefined;
      connection.close();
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
      pendingHeartbeat = message.requestId;
      connection.send(JSON.stringify(clientMessageSchema.parse(message)));
      schedule(reconnect, CONNECTION_TIMEOUT);
    }

    connection.addEventListener("open", () => {
      if (socket === connection) sendHeartbeat();
    });
    connection.addEventListener("message", ({ data }) => {
      if (socket !== connection) return;

      const reply = serverMessageSchema.safeParse(decodeWebSocketJson(data));
      if (
        !reply.success ||
        reply.data.type !== "heartbeat_ack" ||
        reply.data.requestId !== pendingHeartbeat
      ) {
        return;
      }

      pendingHeartbeat = undefined;
      reconnectDelay = INITIAL_RECONNECT_DELAY;
      schedule(sendHeartbeat, HEARTBEAT_INTERVAL);
      onStatus("connected");
    });
    connection.addEventListener("close", reconnect);
    schedule(reconnect, CONNECTION_TIMEOUT);
  }

  // The initial effect can be cleaned up before opening a socket in React Strict Mode.
  schedule(connect, 0);

  return () => {
    clearTimeout(timer);
    const connection = socket;
    socket = undefined;
    connection?.close();
  };
}
