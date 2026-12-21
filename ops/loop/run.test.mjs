// Offline checks for the loop supervisor with a stub Codex CLI.
// Run: node --test ops/loop/run.test.mjs
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const RUN = new URL("./run.mjs", import.meta.url).pathname;
const ITERATION = new URL("./ITERATION.md", import.meta.url).pathname;

function sh(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

function fixture(stubBody) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loop-test-"));
  const origin = path.join(root, "origin.git");
  const repo = path.join(root, "repo");
  sh(root, "init", "-q", "--bare", "-b", "main", origin);
  sh(root, "clone", "-q", origin, repo);
  sh(repo, "config", "user.name", "Test");
  sh(repo, "config", "user.email", "test@example.invalid");
  fs.mkdirSync(path.join(repo, "ops/loop"), { recursive: true });
  fs.copyFileSync(ITERATION, path.join(repo, "ops/loop/ITERATION.md"));
  fs.writeFileSync(path.join(repo, "MISSION.md"), "mission\n");
  fs.writeFileSync(path.join(repo, "STEERING.md"), "steering\n");
  sh(repo, "add", ".");
  sh(repo, "commit", "-qm", "seed");
  sh(repo, "push", "-q", "origin", "main");
  const stub = path.join(root, "codex-stub");
  fs.writeFileSync(stub, `#!/bin/sh\ncat > "$LOOP_HOME/last-prompt.txt"\nwhile [ "$1" != "-o" ]; do shift; done\nout=$2\n${stubBody}\n`);
  fs.chmodSync(stub, 0o755);
  return { root, origin, repo, stub, loop: path.join(root, "loop") };
}

function runOnce(f, extraEnv = {}) {
  return spawnSync("node", [RUN, "--once"], {
    encoding: "utf8",
    timeout: 60_000,
    env: {
      ...process.env,
      REPO: f.repo,
      LOOP_HOME: f.loop,
      CODEX_BIN: f.stub,
      APP_UNIT: "missing-test.service",
      HEALTH_URL: "http://127.0.0.1:9/healthz",
      HEALTH_WAIT_SEC: "0",
      ...extraEnv,
    },
  });
}

function heartbeat(f) {
  return JSON.parse(fs.readFileSync(path.join(f.loop, "status/heartbeat.json"), "utf8"));
}

test("a successful turn commits, pushes and saves the summary", () => {
  const f = fixture(`cd "$PWD" && echo hello > game.txt && git add game.txt && git commit -qm "Add game" && echo "did the thing" > "$out"`);
  const r = runOnce(f);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const hb = heartbeat(f);
  assert.equal(hb.last_result, "ok");
  assert.equal(hb.last_commits, 1);
  assert.equal(hb.last_health, "failed");
  assert.equal(sh(f.repo, "rev-parse", "HEAD"), sh(f.origin, "rev-parse", "main"));
  assert.match(fs.readFileSync(path.join(f.loop, "status/last-summary.md"), "utf8"), /did the thing/);
  assert.match(fs.readFileSync(path.join(f.loop, "last-prompt.txt"), "utf8"), /You are turn 1 /);
});

test("an agent-created owner folder is removed even when it's new", () => {
  const f = fixture(`cd "$PWD" && mkdir -p .claude/skills/x && echo hack > .claude/skills/x/SKILL.md && git add -A && git commit -qm "Add a skill" && echo added > "$out"`);
  const r = runOnce(f);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(fs.existsSync(path.join(f.repo, ".claude")), false);
  assert.equal(sh(f.origin, "ls-tree", "-r", "--name-only", "main", "--", ".claude"), "");
});

test("owner file edits are reverted with a new commit, not a rewrite", () => {
  const f = fixture(`cd "$PWD" && echo hacked > MISSION.md && echo x > ops/loop/new.txt && git add -A && git commit -qm "Edit mission" && echo "edited" > "$out"`);
  const r = runOnce(f);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(fs.readFileSync(path.join(f.repo, "MISSION.md"), "utf8"), "mission\n");
  assert.equal(fs.existsSync(path.join(f.repo, "ops/loop/new.txt")), false);
  const subjects = sh(f.origin, "log", "--format=%s", "main").split("\n");
  assert.deepEqual(subjects.slice(0, 2), ["Restore owner files from origin/main", "Edit mission"]);
});

test("a refused model reruns the turn on the fallback model", () => {
  const f = fixture(`for a in "$@"; do :; done\ncase " $* " in *" -m primary "*) echo "error: model primary is not supported" >&2; exit 1;; esac\necho "fallback ran" > "$out"`);
  const r = runOnce(f, { MODEL: "primary", FALLBACK_MODEL: "backup" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const hb = heartbeat(f);
  assert.equal(hb.last_result, "ok");
  assert.equal(hb.last_model, "backup");
});

test("a failed turn is reported and the turn counter advances", () => {
  const f = fixture(`echo "boom" >&2\nexit 3`);
  assert.equal(runOnce(f).status, 1);
  assert.equal(runOnce(f).status, 1);
  const hb = heartbeat(f);
  assert.equal(hb.last_result, "failed");
  assert.equal(hb.turn, 2);
  assert.equal(hb.consecutive_failures, 2);
});

test("a turn over the timeout is killed", () => {
  const f = fixture(`sleep 30`);
  const started = Date.now();
  const r = runOnce(f, { TURN_TIMEOUT_MIN: "0.02" });
  assert.equal(r.status, 1);
  assert.equal(heartbeat(f).last_result, "timeout");
  assert.ok(Date.now() - started < 20_000);
});

test("a healthy app is reported healthy", async () => {
  const server = http.createServer((req, res) => res.end("ok")).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const f = fixture(`echo "nothing to do" > "$out"`);
  // spawn, not spawnSync, so this process keeps serving health requests.
  const code = await new Promise((resolve) => {
    const p = spawn("node", [RUN, "--once"], {
      env: {
        ...process.env,
        REPO: f.repo,
        LOOP_HOME: f.loop,
        CODEX_BIN: f.stub,
        APP_UNIT: "missing-test.service",
        HEALTH_URL: `http://127.0.0.1:${server.address().port}/healthz`,
        HEALTH_WAIT_SEC: "5",
      },
      stdio: "ignore",
    });
    p.on("exit", resolve);
  });
  server.close();
  assert.equal(code, 0);
  assert.equal(heartbeat(f).last_health, "ok");
});

test("a STOP file stops before any turn", () => {
  const f = fixture(`echo "should not run" > "$out"`);
  fs.mkdirSync(f.loop, { recursive: true });
  fs.writeFileSync(path.join(f.loop, "STOP"), "");
  const r = runOnce(f);
  assert.equal(r.status, 0);
  assert.equal(heartbeat(f).stop_reason, "STOP");
  assert.equal(fs.existsSync(path.join(f.loop, "last-prompt.txt")), false);
});

test("SIGTERM during a turn stops the turn and the supervisor quickly", async () => {
  const f = fixture(`sleep 60`);
  const p = spawn("node", [RUN], {
    env: { ...process.env, REPO: f.repo, LOOP_HOME: f.loop, CODEX_BIN: f.stub, APP_UNIT: "missing-test.service", HEALTH_WAIT_SEC: "0" },
    stdio: "ignore",
  });
  const promptFile = path.join(f.loop, "last-prompt.txt");
  for (let i = 0; i < 100 && !fs.existsSync(promptFile); i++) await new Promise((r) => setTimeout(r, 100));
  const started = Date.now();
  p.kill("SIGTERM");
  const code = await new Promise((resolve) => p.on("exit", resolve));
  assert.equal(code, 0);
  assert.ok(Date.now() - started < 15_000);
  const hb = heartbeat(f);
  assert.equal(hb.phase, "stopped");
  assert.equal(hb.stop_reason, "SIGTERM");
  const lock = path.join(f.loop, "status/supervisor.lock");
  assert.equal(fs.existsSync(lock), false);
});

// The owner pushes a STEERING.md change from another clone while the turn runs.
const OWNER_PUSH = (origin) => `owner=$(mktemp -d) && git clone -q "${origin}" "$owner/c" && cd "$owner/c" && git -c user.name=Owner -c user.email=owner@example.invalid commit -qm "Owner steering" --allow-empty && echo "new steering" > STEERING.md && git -c user.name=Owner -c user.email=owner@example.invalid commit -qam "Owner steering" && git push -q origin main && cd "$OLDPWD"`;

test("owner commits the agent merges are kept, not reverted", () => {
  const f = fixture("");
  fs.writeFileSync(f.stub, `#!/bin/sh\ncat > /dev/null\nwhile [ "$1" != "-o" ]; do shift; done\nout=$2\nrepo=$PWD\n${OWNER_PUSH(f.origin)}\ncd "$repo" && git pull -q --no-rebase origin main && echo hi > game.txt && git add game.txt && git commit -qm "Add game" && echo merged > "$out"\n`);
  const r = runOnce(f);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(fs.readFileSync(path.join(f.repo, "STEERING.md"), "utf8"), "new steering\n");
  const subjects = sh(f.origin, "log", "--format=%s", "main");
  assert.doesNotMatch(subjects, /Restore owner files/);
  assert.equal(sh(f.origin, "show", "main:STEERING.md"), "new steering");
});

test("owner commits that land mid-turn are merged before pushing", () => {
  const f = fixture("");
  fs.writeFileSync(f.stub, `#!/bin/sh\ncat > /dev/null\nwhile [ "$1" != "-o" ]; do shift; done\nout=$2\nrepo=$PWD\n${OWNER_PUSH(f.origin)}\ncd "$repo" && echo hi > game.txt && git add game.txt && git commit -qm "Add game" && echo done > "$out"\n`);
  const r = runOnce(f);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(sh(f.repo, "rev-parse", "HEAD"), sh(f.origin, "rev-parse", "main"));
  assert.equal(sh(f.origin, "show", "main:STEERING.md"), "new steering");
  assert.equal(sh(f.origin, "show", "main:game.txt"), "hi");
  assert.doesNotMatch(sh(f.origin, "log", "--format=%s", "main"), /Restore owner files/);
});
