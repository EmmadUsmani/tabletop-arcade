import {
  clientMessageSchema,
  decodeWebSocketJson,
  requestReferenceSchema,
  type ServerMessage,
} from "@tabletop-arcade/shared";

export function replyToClientMessage(frame: unknown): ServerMessage {
  const decoded = decodeWebSocketJson(frame);
  const request = clientMessageSchema.safeParse(decoded);

  if (!request.success) {
    const reference = requestReferenceSchema.safeParse(decoded);
    return {
      type: "error",
      requestId: reference.data?.requestId ?? null,
      code: "invalid_message",
    };
  }

  switch (request.data.type) {
    case "heartbeat":
      return { type: "heartbeat_ack", requestId: request.data.requestId };
  }
}
