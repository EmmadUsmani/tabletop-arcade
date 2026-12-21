import {
  clientMessageSchema,
  decodeWebSocketJson,
  requestReferenceSchema,
  type ServerMessage,
} from "@tabletop-arcade/shared";
import { type RoomConnection, RoomDirectory } from "./rooms";

export function createArcadeTransport(rooms = new RoomDirectory()) {
  return (send: (message: ServerMessage) => void) => {
    const connection: RoomConnection = { send };

    return {
      receive(frame: unknown) {
        const decoded = decodeWebSocketJson(frame);
        const request = clientMessageSchema.safeParse(decoded);

        if (!request.success) {
          const reference = requestReferenceSchema.safeParse(decoded);
          send({
            type: "error",
            requestId: reference.data?.requestId ?? null,
            code: "invalid_message",
          });
          return;
        }

        if (request.data.type === "heartbeat") {
          send({
            type: "heartbeat_ack",
            requestId: request.data.requestId,
            serverTime: Math.floor(performance.now()),
          });
        } else {
          rooms.receive(connection, request.data);
        }
      },
      close() {
        rooms.disconnect(connection);
      },
    };
  };
}
