#!/usr/bin/env node
// Tabletop Arcade build loop: runs fresh Codex turns back to back, forever.
// Owner file. Runs inside the build VM as the user service tabletop-loop.service.
// Node built-ins only. Private state lives in LOOP_HOME (default ~/loop),
// never in the repository.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const env = process.env;
const HOME = os.homedir();
const LOOP_HOME = env.LOOP_HOME ?? path.join(HOME, "loop");
const REPO = env.REPO ?? path.join(HOME, "tabletop-arcade");
const CODEX = env.CODEX_BIN ?? "box-codex";
const MODEL = env.MODEL ?? "gpt-6.2-sol";
const FALLBACK_MODEL = env.FALLBACK_MODEL ?? "gpt-6-sol";
const EFFORT = env.REASONING_EFFORT ?? "high";
// Reasoning summaries make turns readable in watch.mjs; "none" turns them off.
const REASONING_SUMMARY = env.REASONING_SUMMARY ?? "auto";
const TURN_TIMEOUT_MS = minutes(env.TURN_TIMEOUT_MIN ?? "75");
const RETRY_WAIT_MS = minutes(env.RETRY_WAIT_MIN ?? "5");
const HEALTH_URL = env.HEALTH_URL ?? "http://127.0.0.1:8000/healthz";
const APP_UNIT = env.APP_UNIT ?? "tabletop-arcade.service";
const KEEP_TURNS = Number(env.KEEP_TURNS ?? "300");
const HEALTH_WAIT_MS = Number(env.HEALTH_WAIT_SEC ?? "120") * 1000;
const ONCE = process.argv.includes("--once");
const OWNER_PATHS = ["MISSION.md", "STEERING.md", "ops/loop", ".claude"];

const LOGS = path.join(LOOP_HOME, "logs");
const STATUS = path.join(LOOP_HOME, "status");
const STOP_FILE = path.join(LOOP_HOME, "STOP");
const SUPERVISOR_LOG = path.join(LOGS, "supervisor.log");

let active = null;
let stopping = false;
const state = {
  phase: "starting",
  turn: 0,
  started_at: now(),
  updated_at: now(),
  last_result: "none",
  last_model: "",
  last_commits: 0,
  last_health: "not_checked",
  consecutive_failures: 0,
  next_retry_at: "",
  supervisor_pid: process.pid,
};

function minutes(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`expected positive minutes, got ${value}`);
  return n * 60_000;
}

function now() {
  return new Date().toISOString();
}

function log(message) {
  const line = `${now()} ${message}\n`;
  process.stdout.write(line);
  fs.appendFileSync(SUPERVISOR_LOG, line);
}

function heartbeat(patch = {}) {
  Object.assign(state, patch, { updated_at: now() });
  const file = path.join(STATUS, "heartbeat.json");
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(state, null, 2)}\n`);
  fs.renameSync(`${file}.tmp`, file);
}

function git(args, { timeout = 60_000, allowFail = false } = {}) {
  const result = spawnSync("git", ["-C", REPO, ...args], { encoding: "utf8", timeout });
  if (result.status !== 0 && !allowFail) {
    throw new Error(`git ${args.join(" ")} failed: ${(result.stderr || result.error?.message || "").trim()}`);
  }
  return { ok: result.status === 0, out: (result.stdout ?? "").trim(), err: (result.stderr ?? "").trim() };
}

function acquireLock() {
  const lock = path.join(STATUS, "supervisor.lock");
  try {
    fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
  } catch {
    const pid = Number(fs.readFileSync(lock, "utf8"));
    if (pid && pid !== process.pid && alive(pid)) {
      throw new Error(`another supervisor (pid ${pid}) is running`);
    }
    fs.writeFileSync(lock, String(process.pid));
  }
  process.on("exit", () => {
    try {
      if (Number(fs.readFileSync(lock, "utf8")) === process.pid) fs.rmSync(lock);
    } catch {}
  });
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function nextTurn() {
  const file = path.join(STATUS, "turn");
  const n = (fs.existsSync(file) ? Number(fs.readFileSync(file, "utf8")) || 0 : 0) + 1;
  fs.writeFileSync(file, `${n}\n`);
  return n;
}

function pruneLogs() {
  const turns = [...new Set(fs.readdirSync(LOGS).filter((f) => f.startsWith("turn-")).map((f) => f.split(".")[0]))].sort();
  for (const old of turns.slice(0, Math.max(0, turns.length - KEEP_TURNS))) {
    for (const f of fs.readdirSync(LOGS)) if (f.startsWith(`${old}.`)) fs.rmSync(path.join(LOGS, f), { force: true });
  }
}

function syncFromOrigin() {
  if (!git(["fetch", "--quiet", "origin"], { timeout: 120_000, allowFail: true }).ok) {
    log("WARNING: fetch failed; continuing with local state.");
    return;
  }
  const merge = git(["merge", "--ff-only", "--quiet", "origin/main"], { allowFail: true });
  if (!merge.ok) log(`WARNING: fast-forward failed; continuing with local state. ${merge.err}`);
}

function renderPrompt(turn, prefix) {
  const template = fs.readFileSync(path.join(REPO, "ops/loop/ITERATION.md"), "utf8");
  const summaryFile = path.join(STATUS, "last-summary.md");
  const summary = fs.existsSync(summaryFile) ? fs.readFileSync(summaryFile, "utf8").slice(0, 4000) : "(none yet)";
  const status = git(["status", "--short"], { allowFail: true }).out || "(clean)";
  const values = {
    TURN: String(turn),
    STARTED: state.started_at,
    LAST_RESULT: state.last_result,
    LAST_HEALTH: state.last_health,
    GIT_STATUS: status.slice(0, 2000),
    LAST_SUMMARY: summary,
  };
  const prompt = template.replace(/\{\{(\w+)\}\}/g, (match, key) => values[key] ?? match);
  fs.writeFileSync(`${prefix}.prompt.md`, prompt);
  return `${prefix}.prompt.md`;
}

function killGroup(child, signal) {
  try {
    process.kill(-child.pid, signal);
  } catch {}
}

function runCodex(promptFile, prefix, model, timeoutMs) {
  return new Promise((resolve) => {
    const args = [
      "exec",
      "--dangerously-bypass-approvals-and-sandbox",
      "-C", REPO,
      "--json",
      "-o", `${prefix}.final.md`,
      "-m", model,
      "-c", `model_reasoning_effort="${EFFORT}"`,
      "-c", `model_reasoning_summary="${REASONING_SUMMARY}"`,
      "-",
    ];
    const fds = [fs.openSync(promptFile, "r"), fs.openSync(`${prefix}.jsonl`, "w"), fs.openSync(`${prefix}.err`, "w")];
    let timedOut = false;
    let settled = false;
    const child = spawn(CODEX, args, { cwd: REPO, stdio: fds, detached: true });
    active = child;
    const timer = setTimeout(() => {
      timedOut = true;
      stopChild(child);
    }, timeoutMs);
    const finish = (code, error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      killGroup(child, "SIGKILL");
      for (const fd of fds) fs.closeSync(fd);
      active = null;
      resolve({ code, timedOut, error });
    };
    child.on("error", (error) => finish(127, error.message));
    child.on("exit", (code, signal) => finish(code ?? (signal ? 128 : 1)));
  });
}

function stopChild(child) {
  killGroup(child, "SIGTERM");
  setTimeout(() => killGroup(child, "SIGKILL"), 10_000).unref();
}

function classify(prefix, run) {
  if (run.error) return "launch_failed";
  if (run.timedOut) return "timeout";
  if (run.code === 0) return "ok";
  const text = ["jsonl", "err"].map((ext) => readTail(`${prefix}.${ext}`)).join("\n");
  if (/model[^\n]{0,80}(not supported|does not exist|not found|unavailable|requires a newer)/i.test(text)) {
    return "model_refused";
  }
  if (/usage limit|rate limit|too many requests|\b429\b/i.test(text)) return "limited";
  return "failed";
}

function readTail(file, bytes = 20_000) {
  try {
    const text = fs.readFileSync(file, "utf8");
    return text.slice(-bytes);
  } catch {
    return "";
  }
}

// Merge owner commits that landed on origin/main during the turn.
function mergeOrigin() {
  git(["fetch", "--quiet", "origin"], { timeout: 120_000, allowFail: true });
  const behind = git(["rev-list", "--count", "main..origin/main"], { allowFail: true });
  if (!behind.ok || Number(behind.out) === 0) return;
  const merge = git(["merge", "--no-edit", "--quiet", "origin/main"], { allowFail: true });
  if (merge.ok) {
    log(`Merged ${behind.out} commit(s) from origin/main.`);
  } else {
    git(["merge", "--abort"], { allowFail: true });
    log(`WARNING: merging origin/main failed; the next turn must merge it. ${merge.err}`);
  }
}

// Owner files change only through the owner's pushes, so they always mirror
// origin/main. Any other difference is an agent edit, undone with a new commit
// (history is never rewritten).
function guardOwnerFiles() {
  const committed = git(["diff", "--name-only", "origin/main", "HEAD", "--", ...OWNER_PATHS]).out;
  const dirty = git(["status", "--porcelain", "--", ...OWNER_PATHS]).out;
  if (!committed && !dirty) return;
  log(`WARNING: owner files differ from origin/main; restoring them.\n${committed}\n${dirty}`);
  // git restore fails on a pathspec that matches nothing, so skip owner paths
  // that exist neither on origin/main nor locally.
  const known = OWNER_PATHS.filter(
    (p) => git(["ls-tree", "-r", "--name-only", "origin/main", "--", p]).out || git(["ls-files", "--", p]).out,
  );
  if (known.length) git(["restore", "--source=origin/main", "--staged", "--worktree", "--", ...known]);
  git(["clean", "-fdq", "--", ...OWNER_PATHS]);
  if (committed) {
    git(["-c", "core.hooksPath=/dev/null", "commit", "-q", "-m", "Restore owner files from origin/main", "--", ...known]);
  }
}

function pushAhead() {
  const ahead = git(["rev-list", "--count", "origin/main..main"], { allowFail: true });
  if (!ahead.ok || Number(ahead.out) === 0) return;
  const push = git(["push", "--quiet", "origin", "main"], { timeout: 120_000, allowFail: true });
  log(push.ok ? `Pushed ${ahead.out} commit(s).` : `WARNING: push failed; commits stay for the next turn. ${push.err}`);
}

async function restartApp() {
  const restart = spawnSync("systemctl", ["--user", "restart", APP_UNIT], { encoding: "utf8", timeout: 600_000 });
  if (restart.status !== 0) log(`WARNING: restarting ${APP_UNIT} failed. ${(restart.stderr ?? "").trim()}`);
}

async function healthCheck() {
  const deadline = Date.now() + HEALTH_WAIT_MS;
  do {
    try {
      const response = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(5_000) });
      if (response.ok) return "ok";
    } catch {}
    await sleep(3_000);
  } while (Date.now() < deadline && !stopping);
  return "failed";
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitBeforeRetry(ms) {
  const wake = Date.now() + ms;
  heartbeat({ phase: "retry_wait", next_retry_at: new Date(wake).toISOString() });
  log(`Waiting ${Math.round(ms / 60_000)}m before the next turn.`);
  while (Date.now() < wake && !stopping && !fs.existsSync(STOP_FILE)) await sleep(5_000);
  heartbeat({ next_retry_at: "" });
}

async function turnOnce() {
  pruneLogs();
  const turn = nextTurn();
  const prefix = path.join(LOGS, `turn-${String(turn).padStart(6, "0")}`);
  heartbeat({ phase: "preparing", turn });
  syncFromOrigin();
  const base = git(["rev-parse", "HEAD"]).out;
  const promptFile = renderPrompt(turn, prefix);

  heartbeat({ phase: "running", turn_started_at: now() });
  log(`Turn ${turn} starting on ${MODEL}.`);
  const started = Date.now();
  let model = MODEL;
  let result = classify(prefix, await runCodex(promptFile, prefix, model, TURN_TIMEOUT_MS));
  const left = TURN_TIMEOUT_MS - (Date.now() - started);
  if (result === "model_refused" && FALLBACK_MODEL && !stopping && left > 60_000) {
    for (const ext of ["jsonl", "err"]) fs.renameSync(`${prefix}.${ext}`, `${prefix}.${ext}.primary`);
    model = FALLBACK_MODEL;
    log(`WARNING: ${MODEL} was refused; rerunning turn ${turn} on ${model}.`);
    result = classify(prefix, await runCodex(promptFile, prefix, model, left));
  }
  if (stopping) return "stopped";

  heartbeat({ phase: "publishing" });
  mergeOrigin();
  guardOwnerFiles();
  const commits = Number(git(["rev-list", "--count", `${base}..HEAD`]).out);
  pushAhead();
  if (commits > 0) await restartApp();
  const health = await healthCheck();

  const final = `${prefix}.final.md`;
  if (fs.existsSync(final) && fs.statSync(final).size > 0) {
    fs.copyFileSync(final, path.join(STATUS, "last-summary.md"));
  }
  const failures = result === "ok" ? 0 : state.consecutive_failures + 1;
  heartbeat({
    phase: "between_turns",
    last_result: result,
    last_model: model,
    last_commits: commits,
    last_health: health,
    consecutive_failures: failures,
    turn_finished_at: now(),
  });
  log(`Turn ${turn} finished: result=${result} model=${model} commits=${commits} health=${health}.`);
  return result;
}

// Carry results across restarts (reboots, `box stop`) so the next prompt and
// the failure count still reflect the last turn.
function restorePreviousState() {
  try {
    const previous = JSON.parse(fs.readFileSync(path.join(STATUS, "heartbeat.json"), "utf8"));
    for (const key of ["last_result", "last_model", "last_commits", "last_health", "consecutive_failures"]) {
      if (key in previous) state[key] = previous[key];
    }
  } catch {}
}

function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  log(`Received ${signal}; stopping.`);
  if (active) stopChild(active);
  heartbeat({ phase: "stopped", stop_reason: signal });
  setTimeout(() => process.exit(0), 12_000).unref();
  if (!active) process.exit(0);
}

async function main() {
  for (const dir of [LOGS, STATUS]) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  acquireLock();
  restorePreviousState();
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  log(`Supervisor ${process.pid} starting (repo ${REPO}, codex ${CODEX}).`);
  heartbeat({ phase: "starting" });
  while (!stopping) {
    if (fs.existsSync(STOP_FILE)) {
      log("STOP file present; stopping.");
      heartbeat({ phase: "stopped", stop_reason: "STOP" });
      return;
    }
    let result;
    try {
      result = await turnOnce();
    } catch (error) {
      result = "supervisor_error";
      log(`ERROR: ${error.stack ?? error}`);
      heartbeat({ last_result: result, consecutive_failures: state.consecutive_failures + 1 });
    }
    if (stopping) break;
    if (ONCE) {
      heartbeat({ phase: "stopped", stop_reason: "once" });
      process.exitCode = result === "ok" ? 0 : 1;
      return;
    }
    if (result !== "ok") await waitBeforeRetry(RETRY_WAIT_MS);
  }
  if (active) await new Promise((resolve) => active.on("exit", resolve));
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
