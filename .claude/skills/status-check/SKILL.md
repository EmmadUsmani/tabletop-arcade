---
name: status-check
description: Report how Tabletop Arcade and its build loop on homebox are doing. Use when the owner asks "how's it going", "what's the agent doing", "any problems", "status", or how last night or this morning went, even without naming this skill.
---

# Status check

Find out what changed, judge whether it was useful, and report in plain language.

## 1. Gather

From the repo root on the laptop, run `status.sh` with the hours to look back
(default 12):

```bash
bash .claude/skills/status-check/status.sh 12
```

It pulls `main`, then prints:
- commits in the window, and the share of them that only guard or re-check;
- the latest steering, the latest `PROGRESS.md` entry and open tasks;
- recent `NEEDS_FROM_HUMAN.md` changes;
- from the build VM:
  - the services, `/healthz`, disk and the checkout's sync with GitHub;
  - the loop heartbeat, recent turns and loop warnings in the window;
  - per-turn token use;
- from the homebox host:
  - the VM's status and health, and the GitHub proxy mode;
  - refused pushes in the window;
- whether the game page loads from this machine.

The script reaches the VM with the laptop's `ssh games` alias, or through the
homebox host (`HOMEBOX_HOST`, else the Tailscale peer named like `ubuntu`).
If neither works, say so and use the GitHub side alone.

To watch a turn live, see `ops/loop/README.md` ("Watching Codex live").

## 2. Judge

Don't just relay the commits. Check:

- **Direction:** do the commits match the newest `STEERING.md` entries and the
  game order in `MISSION.md`? Many small commits on old screens, or endless
  verification, is a warning sign.
- **Loop health:**
  - failed or timed-out turns, or `consecutive_failures` above 0;
  - push failures, or commits piling up ahead of `origin/main`;
  - `Restore owner files` commits, which mean the agent edited owner files.
- **The live app:** an unhealthy `/healthz`, or a page that doesn't load.
- **Claims of being blocked:** check the real state yourself. For homebox
  problems, read the host's `~/.homebox/boxes/games/run/vmnet.log` (refused
  requests carry a `reason`).
- **`NEEDS_FROM_HUMAN.md`:** did the agent add anything for the owner?
- **Anything surprising:** read the source. The diff or the turn log
  (`node ~/tabletop-arcade/ops/loop/watch.mjs --turn N` in the VM) usually
  explains more than a commit message.

Stop once you can answer. Don't investigate what the answer doesn't need.

## 3. Report

- First sentence: is it going well, and does anything need the owner?
- Then what's done, what's in progress and what's coming next, briefly.
- Say what you verified yourself and what you only read in the agent's notes.
- Propose steering if needed (see the `steer` skill), but don't add it without
  approval.
- Report homebox problems with evidence. Fixes to homebox go through a homebox
  PR; don't patch around them here without saying so.
