// Offline checks for the read-only loop viewer.
// Run: node --test ops/loop/watch.test.mjs
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const WATCH = new URL("./watch.mjs", import.meta.url).pathname;

const events = [
  { type: "thread.started", thread_id: "t" },
  { type: "turn.started" },
  { type: "item.completed", item: { id: "1", type: "agent_message", text: "Checking the tests first." } },
  { type: "item.completed", item: { id: "2", type: "reasoning", text: "**The room test fails because the host leaves early.**" } },
  { type: "item.started", item: { id: "3", type: "command_execution", command: '/bin/bash -lc "bun run test"', status: "in_progress" } },
  { type: "item.completed", item: { id: "3", type: "command_execution", command: '/bin/bash -lc "bun run test"', aggregated_output: "line1\nline2\n\x1b[31mred\x1b[0m done\n", exit_code: 1, status: "completed" } },
  { type: "item.completed", item: { id: "4", type: "file_change", changes: [{ path: "/repo/packages/server/src/rooms.ts", kind: "update" }, { path: "/repo/notes.md", kind: "add" }] } },
  { type: "turn.completed", usage: { input_tokens: 1000, cached_input_tokens: 400, output_tokens: 500, reasoning_output_tokens: 200 } },
];

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "watch-test-"));
  const logs = path.join(root, "logs");
  fs.mkdirSync(logs);
  return { root, logs };
}

function write(file, list) {
  fs.writeFileSync(file, list.map((e) => JSON.stringify(e)).join("\n") + "\n");
}

test("prints messages, thinking, commands, output, edits and token use", () => {
  const f = fixture();
  const file = path.join(f.logs, "turn-000007.jsonl");
  write(file, events);
  const r = spawnSync("node", [WATCH, "--file", file, "--no-follow"], { encoding: "utf8", env: { ...process.env, REPO: "/repo", NO_COLOR: "1" } });
  assert.equal(r.status, 0, r.stderr);
  const out = r.stdout;
  assert.match(out, /── turn 7/);
  assert.match(out, /agent Checking the tests first\./);
  assert.match(out, /thinking The room test fails because the host leaves early\.\n/);
  assert.match(out, /\$ bun run test/);
  assert.match(out, /exit 1/);
  assert.match(out, /red done/);
  assert.doesNotMatch(out, /\x1b\[31m/);
  assert.match(out, /edit ~ packages\/server\/src\/rooms\.ts, \+ notes\.md/);
  assert.match(out, /turn done: 1 command\(s\), 1 failed, 2 file edit\(s\), tokens: 500 out \(200 reasoning\), 1000 in \(400 cached\), summaries ≈13 tok \(2\.6% of output\)/);
});

test("--stats reports each turn's summary share", () => {
  const f = fixture();
  write(path.join(f.logs, "turn-000001.jsonl"), events);
  write(path.join(f.logs, "turn-000002.jsonl"), events.filter((e) => e.item?.type !== "reasoning"));
  const r = spawnSync("node", [WATCH, "--stats"], { encoding: "utf8", env: { ...process.env, LOOP_HOME: f.root } });
  assert.equal(r.status, 0, r.stderr);
  const rows = r.stdout.trim().split("\n");
  assert.equal(rows.length, 3);
  assert.match(rows[1], /^1\s+500\s+200\s+13\s+2\.6%\s+1000$/);
  assert.match(rows[2], /^2\s+500\s+200\s+0\s+0\.0%\s+1000$/);
});

test("follows into the next turn as it appears", async () => {
  const f = fixture();
  write(path.join(f.logs, "turn-000001.jsonl"), events.slice(0, 3));
  const p = spawn("node", [WATCH], { env: { ...process.env, LOOP_HOME: f.root, NO_COLOR: "1" } });
  let out = "";
  p.stdout.on("data", (d) => (out += d));
  const until = async (re) => {
    for (let i = 0; i < 50 && !re.test(out); i++) await new Promise((r) => setTimeout(r, 100));
  };
  await until(/Checking the tests first/);
  write(path.join(f.logs, "turn-000002.jsonl"), [{ type: "item.completed", item: { type: "agent_message", text: "Second turn here." } }]);
  await until(/Second turn here/);
  p.kill("SIGINT");
  await new Promise((r) => p.on("exit", r));
  assert.match(out, /── turn 1[\s\S]*Checking the tests first[\s\S]*── turn 2[\s\S]*Second turn here/);
});
