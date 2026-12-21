---
name: steer
description: Write instructions for the Tabletop Arcade build loop in STEERING.md after the owner approves them. Use when the owner says yes to proposed steering, or asks to steer, tell the agent, or change its priorities. Don't use during discussion, or when the owner says not to steer yet.
---

# Steer the build loop

Steering directs an unattended agent, so approval and wording both matter. If
the owner hasn't approved this exact direction, propose the text and stop.

## 1. Before writing

- `git pull --ff-only origin main`, then read `STEERING.md`, the open items in
  `TASKS.md` and the last entries in `PROGRESS.md`. Another session may have
  just steered something related, or the agent may already be doing it.
- If this conflicts with an existing entry's priority, ask the owner to choose.
- Re-read the relevant part of `MISSION.md`. `STEERING.md` overrides it, so
  make any change to the mission's intent explicit.

## 2. Write the entry

Add a new entry at the top of `## Current`, newest first:

```markdown
### YYYY-MM-DD: short title
```

Make sure it says:

- **Why,** in a sentence or two, with the facts it rests on.
- **Priority** relative to named tasks or earlier entries.
- **What to do,** in order, with exact files where you know them.
- **What not to do,** and when to stop.
- **Done when,** in terms the agent can check (tests, a Playwright flow, a
  screenshot).

Keep it to the owner's decision. Put a larger design in a doc under `docs/`
and link it.

The agent can't edit `STEERING.md`. It reports progress on steering in
`PROGRESS.md`. If the new entry replaces an older one, edit or remove the
older text so the two don't contradict each other; move superseded entries
under `### Earlier`.

## 3. Publish

```bash
git add STEERING.md && git commit -m "Steer <what>"
git push origin main
```

Commit and push straight away; the loop reads `STEERING.md` at the start of
each turn. If the push is rejected, `git pull --ff-only origin main` (or merge)
and push again. Never force-push: a ruleset protects `main`.

## 4. Finish

Tell the owner the commit, what the agent will do, and when it will see it (the
start of the next turn). To confirm, check the next turn's `PROGRESS.md` entry,
or watch it live with `ops/loop/watch.mjs`.
