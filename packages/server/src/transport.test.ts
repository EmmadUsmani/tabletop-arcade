import { serverMessageSchema } from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import { replyToClientMessage } from "./transport";

describe("server transport", () => {
  it("returns each heartbeat request ID in its reply", () => {
    for (const requestId of [12, 4]) {
      const frame = JSON.stringify({ type: "heartbeat", requestId });
      expect(serverMessageSchema.parse(replyToClientMessage(frame))).toEqual({
        type: "heartbeat_ack",
        requestId,
      });
    }
  });

  it.each([
    ['{"type":"unknown","requestId":7}', 7],
    ['{"type":"heartbeat","requestId":8,"extra":true}', 8],
    ['{"type":"heartbeat","requestId":"9"}', null],
    ['{"type":"heartbeat","requestId":0}', null],
    ['{"type":"heartbeat","requestId":9007199254740992}', null],
    ['{"type":"heartbeat"}', null],
    ['{"type":', null],
    [new Uint8Array([123, 125]), null],
  ])(
    "rejects invalid messages and preserves usable request IDs",
    (frame, requestId) => {
      expect(serverMessageSchema.parse(replyToClientMessage(frame))).toEqual({
        type: "error",
        code: "invalid_message",
        requestId,
      });
    },
  );
});
