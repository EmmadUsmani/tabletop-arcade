# Needs from the owner

Questions, blockers and decisions for the owner. Make the most reasonable
call, record it here and keep working. The owner answers in `STEERING.md`.

## 2026-12-21 · Turn 6

- GitHub refused updates to `main` with `Git objects could not be verified`.
  The failure persisted across a normal retry and a non-thin push. Local
  strict object verification and a fast-forward into a temporary bare
  repository passed. The live app runs local `main` with `f0ca1ec`.
  Publishing is blocked pending verification of the GitHub push path.

## 2026-12-21 · Turn 7

- The owner advanced remote `main` with demo-first priorities, and the update
  merged cleanly. GitHub refused the subsequent fast-forward push with
  `Git objects could not be verified`. The verified rules engine is committed
  locally and the live app is healthy.

## 2026-12-21 · Turn 9

- Confirmed the previously blocked rules engine is present on remote `main`.
  No owner decision is needed for the blackjack demo.
