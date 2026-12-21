import { z } from "zod";

export const webSocketPath = "/ws";

const requestIdSchema = z.int().positive();

export const requestReferenceSchema = z.object({ requestId: requestIdSchema });

export const clientMessageSchema = z.strictObject({
  type: z.literal("heartbeat"),
  requestId: requestIdSchema,
});

export const serverMessageSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("heartbeat_ack"),
    requestId: requestIdSchema,
  }),
  z.strictObject({
    type: z.literal("error"),
    requestId: requestIdSchema.nullable(),
    code: z.literal("invalid_message"),
  }),
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;
export type ServerMessage = z.infer<typeof serverMessageSchema>;

export function decodeWebSocketJson(frame: unknown): unknown {
  if (typeof frame !== "string") return undefined;

  try {
    return JSON.parse(frame);
  } catch {
    return undefined;
  }
}
