# Build loop

Owner files: the build agent must not edit anything here.

A Codex supervisor runs inside a [homebox](https://github.com/EmmadUsmani/homebox)
Ubuntu VM on the owner's machine. It starts a fresh `box-codex exec` turn as
soon as the previous one ends, forever. There's no run deadline, usage cap
or pacing.

| File | What it is |
|---|---|
| `run.mjs` | The supervisor (Node built-ins only) |
| `ITERATION.md` | The prompt for every turn |
| `tabletop-loop.service` | User service that runs the supervisor |
| `tabletop-arcade.service` | User service that builds and runs the live app on port 8000 |
| `setup.sh` | Idempotent guest setup: Bun, Playwright's Chromium, Git identity, services, lingering |
| `watch.mjs` | Read-only live view of the current turn (see below) |
| `restart-after-turn.sh` | Restarts the loop on the latest harness once the current turn ends |
| `run.test.mjs`, `watch.test.mjs` | Offline tests: `node --test ops/loop/run.test.mjs ops/loop/watch.test.mjs` |

## Each turn

1. Fast-forward from `origin/main`, which picks up `STEERING.md` edits.
2. Run Codex (`gpt-6.2-sol`, high reasoning effort) with the rendered prompt,
   capped at 75 minutes. If the provider refuses the model, rerun the turn
   on `gpt-6-sol`.
3. Merge any owner commits that reached `origin/main` during the turn. Then
   make `MISSION.md`, `STEERING.md`, `ops/loop/` and `.claude/` match `origin/main`,
   undoing agent edits with a new commit (history is never rewritten).
4. Push unpushed commits.
5. If the turn committed, restart the live app; then check `/healthz`.
6. Save the turn's summary for the next prompt and update the heartbeat.

A successful turn is followed straight away by the next one. A failed,
refused or timed-out turn waits 5 minutes, then tries again. Nothing stops
the loop except a `STOP` file or stopping the service.

## Setup (once)

On the homebox host:

```sh
box new games --cpus 12 --memory 8 --disk 60 --codex --github
box ssh games
```

In the guest:

```sh
git clone https://github.com/EmmadUsmani/tabletop-arcade.git ~/tabletop-arcade
GIT_NAME='…' GIT_EMAIL='…' bash ~/tabletop-arcade/ops/loop/setup.sh
systemctl --user start tabletop-loop.service
```

## Daily use

- **Evening:** `box stop games` on the host, then shut the machine down. The
  running turn is cut short; its edits stay in the checkout for the next turn.
- **Morning:** boot, then `box start games`. Both services start with the
  VM and the loop resumes.
- **Play:** open the VM's published port 8000 from any device on the home
  network (`box open --print games` on the host shows the URL).
- **Steer:** edit `STEERING.md` on GitHub.

## Watching Codex live

`watch.mjs` follows the newest turn's Codex log and prints it readably:
- the agent's messages;
- its reasoning summaries ("thinking");
- each command with the end of its output;
- file edits;
- token use when the turn ends.

It moves to the next turn by itself. It only reads, so it can't affect the
loop. Ctrl-C stops watching.

```sh
ssh games -t node tabletop-arcade/ops/loop/watch.mjs              # from the laptop
box ssh games -- node tabletop-arcade/ops/loop/watch.mjs          # on the host
node ~/tabletop-arcade/ops/loop/watch.mjs --lines 20              # more output per command
node ~/tabletop-arcade/ops/loop/watch.mjs --turn 42               # replay a turn, then follow
node ~/tabletop-arcade/ops/loop/watch.mjs --stats                 # token use and summary share per turn
```

The loop asks Codex for reasoning summaries (`REASONING_SUMMARY=auto`), so
the viewer can show why it acts. These are the summaries Codex shows in its
own UI, not its hidden reasoning. They add a little output; `--stats` shows
how much. Set `Environment=REASONING_SUMMARY=none` in a unit override to turn
them off.

## Watching it (in the guest)

```sh
cat ~/loop/status/heartbeat.json
tail -f ~/loop/logs/supervisor.log
journalctl --user -u tabletop-loop.service -f
```

Stop after the current turn: `touch ~/loop/STOP`. Stop now:
`systemctl --user stop tabletop-loop.service`. Resume:
`rm -f ~/loop/STOP && systemctl --user start tabletop-loop.service`.

Turn logs (`~/loop/logs/turn-*`) are private and stay in the guest. The
newest 300 turns are kept.
