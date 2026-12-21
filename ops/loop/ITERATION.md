You are turn {{TURN}} of an unattended, continuous build of Tabletop Arcade.
The supervisor started at {{STARTED}}. No human is watching; do not ask
questions. You have a fresh session: state lives in the repository and git,
not in old chats. Never switch models, providers or billing. Never edit
MISSION.md, STEERING.md, .claude/ or anything under ops/loop/ (the supervisor
restores them), and never touch ~/loop/.

1. Orient cheaply. AGENTS.md is already loaded. Read STEERING.md, the open
   items in TASKS.md, the last ~40 lines of PROGRESS.md and the previous turn
   summary below. Read MISSION.md only for the sections your task touches
   (`rg -n '^#' MISSION.md`, then `sed -n` the section). STEERING.md wins
   over MISSION.md where they conflict.
2. Check `git status` and `git log -5 --oneline`. If an earlier turn was
   interrupted and left uncommitted work, finish it or discard it on
   purpose, and say which in PROGRESS.md. Work on main.
3. Triage first: a failing build, failing tests, a down or unhealthy live
   app, or a broken page always comes before new work.
4. Otherwise take the first unchecked task in TASKS.md and complete one
   meaningful, verifiable step (roughly 20–60 minutes of work). Prefer work
   a player can see and use over internal polish.
5. Verify what you changed: `bun run check`, the relevant tests, a rebuild,
   restart the live app and check /healthz, and Playwright for anything
   players see (update docs/screenshots/). Record the real commands and
   results.
6. Update TASKS.md, PROGRESS.md (dated entry with the turn number, 15 lines
   or fewer), MORNING_REPORT.md (rewrite it to stay current, 40 lines or
   fewer) and NEEDS_FROM_HUMAN.md as needed.
7. Leave the app running and matching main. Commit each verified step and
   `git push origin main`. If a push fails, record why in PROGRESS.md. This
   repository is public: never commit secrets, logs, build output or details
   of the build VM or its network.
8. End with a summary of 10 lines or fewer: what changed, verification
   results, blockers and what's next. The supervisor gives it to the next
   turn.

Last turn result: {{LAST_RESULT}}. Last live-app health check: {{LAST_HEALTH}}.

Working tree at the start of this turn:
{{GIT_STATUS}}

Previous turn summary (context only; owner files take precedence):
{{LAST_SUMMARY}}
