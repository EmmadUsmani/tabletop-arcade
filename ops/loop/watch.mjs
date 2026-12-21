#!/usr/bin/env node
// Read-only live view of the build loop: follows the newest turn's Codex log
// and prints it readably. Owner file. Node built-ins only.
//
//   node ~/tabletop-arcade/ops/loop/watch.mjs            follow live (Ctrl-C to stop)
//   node watch.mjs --lines 20                            show more command output
//   node watch.mjs --turn 42                             replay one turn, then follow
//   node watch.mjs --stats                               per-turn token use and summary share
//   node watch.mjs --file F.jsonl --no-follow            print one log and exit
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
};

const LOOP_HOME = process.env.LOOP_HOME ?? path.join(os.homedir(), "loop");
const LOGS = path.join(LOOP_HOME, "logs");
const REPO = process.env.REPO ?? path.join(os.homedir(), "tabletop-arcade");
const OUTPUT_LINES = Number(option("--lines", "6"));
const FOLLOW = !flag("--no-follow");
const color = process.stdout.isTTY && !process.env.NO_COLOR;

const paint = (code) => (text) => (color ? `\x1b[${code}m${text}\x1b[0m` : text);
const dim = paint("2");
const bold = paint("1");
const red = paint("31");
const green = paint("32");
const yellow = paint("33");
const magenta = paint("35");
const cyan = paint("36");

// Strip terminal control sequences from anything the agent or its commands printed.
function clean(text) {
  return String(text ?? "")
    .replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, "")
    .replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)/g, "")
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "");
}

function time() {
  return dim(new Date().toLocaleTimeString([], { hour12: false }));
}

function indent(text, prefix = "    ") {
  return text.split("\n").map((line) => prefix + line).join("\n");
}

function shortCommand(command) {
  const text = clean(command);
  const wrapped = text.match(/^\/bin\/(?:ba)?sh -lc (["'])([\s\S]*)\1$/);
  return wrapped ? wrapped[2].replace(/\\"/g, '"') : text;
}

function tail(text, lines) {
  const all = clean(text).replace(/\s+$/, "").split("\n");
  if (!all[0]) return "";
  const shown = all.slice(-lines);
  const hidden = all.length - shown.length;
  return (hidden > 0 ? dim(`    … ${hidden} more line(s)\n`) : "") + dim(indent(shown.join("\n")));
}

function relative(file) {
  return file.startsWith(REPO + "/") ? file.slice(REPO.length + 1) : file;
}

// Per-turn accounting for --stats and the turn footer.
function newStats() {
  return { commands: 0, failed: 0, edits: 0, summaryChars: 0, usage: null };
}

function render(event, stats) {
  const item = event.item ?? {};
  switch (event.type) {
    case "thread.started":
      return null;
    case "turn.started":
      return null;
    case "turn.completed": {
      stats.usage = event.usage ?? null;
      return footer(stats);
    }
    case "turn.failed":
    case "error":
      return `${time()} ${red("error")} ${clean(event.error?.message ?? event.message ?? JSON.stringify(event))}`;
  }
  if (event.type === "item.started" && item.type === "command_execution") {
    return `${time()} ${yellow("$")} ${bold(shortCommand(item.command))}`;
  }
  if (event.type !== "item.completed") return null;
  switch (item.type) {
    case "agent_message":
      return `${time()} ${cyan("agent")} ${clean(item.text)}`;
    case "reasoning": {
      // Summaries arrive as Markdown, often just **headings**.
      const text = clean(item.text ?? (item.summary ?? []).map((s) => s.text ?? s).join("\n")).replace(/\*\*(.+?)\*\*/g, "$1");
      stats.summaryChars += text.length;
      const lines = text.split("\n").filter((line) => line.trim());
      if (!lines.length) return null;
      return `${time()} ${magenta("thinking")} ${dim(lines[0])}${lines.length > 1 ? "\n" + dim(indent(lines.slice(1).join("\n"), "           ")) : ""}`;
    }
    case "command_execution": {
      stats.commands += 1;
      const ok = item.exit_code === 0;
      if (!ok) stats.failed += 1;
      const status = ok ? green("ok") : red(`exit ${item.exit_code ?? "?"}`);
      const output = OUTPUT_LINES > 0 ? tail(item.aggregated_output, OUTPUT_LINES) : "";
      return `    ${status}${output ? "\n" + output : ""}`;
    }
    case "file_change": {
      stats.edits += (item.changes ?? []).length;
      const files = (item.changes ?? []).map((c) => `${c.kind === "add" ? "+" : c.kind === "delete" ? "-" : "~"} ${relative(c.path)}`);
      return `${time()} ${green("edit")} ${files.join(", ")}`;
    }
    case "tool_call":
      return item.tool && item.tool !== "exec" ? `${time()} ${dim("tool")} ${clean(item.tool)}` : null;
    case "web_search":
      return `${time()} ${dim("search")} ${clean(item.query)}`;
    case "todo_list":
      return `${time()} ${dim("plan")}\n${dim(indent((item.items ?? []).map((t) => `${t.completed ? "[x]" : "[ ]"} ${clean(t.text)}`).join("\n")))}`;
    default:
      return null;
  }
}

function summaryShare(stats) {
  const output = stats.usage?.output_tokens;
  if (!output) return "";
  // About four characters per token for English text.
  const summaryTokens = Math.round(stats.summaryChars / 4);
  return `, summaries ≈${summaryTokens} tok (${((100 * summaryTokens) / output).toFixed(1)}% of output)`;
}

function footer(stats) {
  const u = stats.usage;
  const tokens = u
    ? `, tokens: ${u.output_tokens ?? "?"} out (${u.reasoning_output_tokens ?? "?"} reasoning), ${u.input_tokens ?? "?"} in (${u.cached_input_tokens ?? "?"} cached)${summaryShare(stats)}`
    : "";
  return `${time()} ${bold("turn done")}: ${stats.commands} command(s), ${stats.failed} failed, ${stats.edits} file edit(s)${tokens}`;
}

function turnFiles() {
  if (!fs.existsSync(LOGS)) return [];
  return fs.readdirSync(LOGS).filter((f) => /^turn-\d+\.jsonl$/.test(f)).sort();
}

function turnNumber(file) {
  const match = path.basename(file).match(/turn-(\d+)/);
  return match ? Number(match[1]) : NaN;
}

// Read whole lines appended since `offset`; returns the new offset.
function readNew(file, offset, onLine) {
  let size;
  try {
    size = fs.statSync(file).size;
  } catch {
    return offset;
  }
  if (size <= offset) return offset;
  const fd = fs.openSync(file, "r");
  const buffer = Buffer.alloc(size - offset);
  fs.readSync(fd, buffer, 0, buffer.length, offset);
  fs.closeSync(fd);
  const text = buffer.toString("utf8");
  const end = text.lastIndexOf("\n");
  if (end < 0) return offset;
  for (const line of text.slice(0, end).split("\n")) if (line) onLine(line);
  return offset + Buffer.byteLength(text.slice(0, end + 1));
}

function printLine(line, stats) {
  let event;
  try {
    event = JSON.parse(line);
  } catch {
    return;
  }
  const out = render(event, stats);
  if (out) console.log(out);
}

function statsReport() {
  const files = turnFiles().slice(-Number(option("--stats-turns", "20")));
  console.log("turn   output  reasoning   summary≈tok  share   input");
  for (const name of files) {
    const stats = newStats();
    for (const line of fs.readFileSync(path.join(LOGS, name), "utf8").split("\n")) {
      if (!line) continue;
      try {
        render(JSON.parse(line), stats);
      } catch {}
    }
    const u = stats.usage;
    const summary = Math.round(stats.summaryChars / 4);
    const share = u?.output_tokens ? `${((100 * summary) / u.output_tokens).toFixed(1)}%` : "-";
    console.log(
      [String(turnNumber(name)).padEnd(5), String(u?.output_tokens ?? "-").padStart(7), String(u?.reasoning_output_tokens ?? "-").padStart(10),
        String(summary).padStart(13), share.padStart(6), String(u?.input_tokens ?? "-").padStart(9)].join(" "),
    );
  }
}

function header(file) {
  const n = turnNumber(file);
  console.log(`\n${bold(Number.isNaN(n) ? "──" : `── turn ${n}`)} ${dim(path.basename(file))}`);
}

async function follow() {
  const supervisorLog = path.join(LOGS, "supervisor.log");
  if (fs.existsSync(supervisorLog)) {
    const recent = fs.readFileSync(supervisorLog, "utf8").trim().split("\n").slice(-4);
    console.log(dim(recent.map(clean).join("\n")));
  }
  const requested = option("--turn", null);
  let current = requested
    ? path.join(LOGS, `turn-${String(requested).padStart(6, "0")}.jsonl`)
    : turnFiles().map((f) => path.join(LOGS, f)).at(-1);
  if (!current || !fs.existsSync(current)) {
    console.log(dim("No turn logs yet; waiting…"));
  }
  let offset = 0;
  let stats = newStats();
  if (current && fs.existsSync(current)) header(current);
  while (true) {
    if (current) offset = readNew(current, offset, (line) => printLine(line, stats));
    const newest = turnFiles().map((f) => path.join(LOGS, f)).at(-1);
    if (newest && newest !== current && (!current || turnNumber(newest) > turnNumber(current))) {
      if (current) offset = readNew(current, offset, (line) => printLine(line, stats));
      current = newest;
      offset = 0;
      stats = newStats();
      header(current);
      continue;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

if (flag("--stats")) {
  statsReport();
} else if (option("--file", null)) {
  const file = option("--file", null);
  const stats = newStats();
  header(file);
  let offset = readNew(file, 0, (line) => printLine(line, stats));
  while (FOLLOW) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    offset = readNew(file, offset, (line) => printLine(line, stats));
  }
} else {
  process.on("SIGINT", () => process.exit(0));
  await follow();
}
