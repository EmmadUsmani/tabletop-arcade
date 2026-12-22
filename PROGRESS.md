# Progress

Newest last. Each turn adds a dated entry of 15 lines or fewer: what changed,
the commands run and their results, and what's next.

## 2026-12-21 · Turn 1

- Started from a clean `main` with no app scaffold and an inactive live service.
- Added the Bun workspaces, strict TypeScript, Biome, Hono readiness and the React Three Fiber blackjack preview.
- Scoped Biome to code and configuration after its initial format pass changed Markdown. Restored the affected files before proceeding.
- `bun install --frozen-lockfile` and `bun run check` passed. `bun run test` passed 4 unit tests.
- `bun run build` passed. Vite reported a size warning for the lazy-loaded 3D preview chunk.
- `UPDATE_SCREENSHOTS=1 bun run e2e` passed 4 Chromium tests after aligning the capture with the first rendered card face. Inspected the desktop and narrow screenshots.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS http://localhost:8000/healthz` returned `{"status":"ok"}` and `curl -fsS http://localhost:8000/` served the landing page.
- Next is the WebSocket transport with shared schemas, request IDs, heartbeat and reconnect backoff.

## 2026-12-21 · Turn 3

- Started from clean `main` with the live service healthy. Baseline `bun run check`, `bun run test` (4 tests) and `bun run e2e` (4 tests) passed.
- Added `/ws` with shared Zod schemas, correlated replies, heartbeat timeouts and capped exponential reconnect. The landing page shows connection status.
- `bun install --frozen-lockfile` passed. `bun run check` initially found a Playwright callback type error and passed after correction. `bun run test` passed 17 tests.
- `UPDATE_SCREENSHOTS=1 bun run e2e` ran `bun run build` and passed 6 Chromium tests, including reconnection across two browser contexts. Reviewed refreshed desktop and narrow screenshots. The existing 3D chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS` confirmed HTTP 200 for live `/healthz` and `/`. A Node WebSocket smoke test received the expected heartbeat acknowledgement.
- Next is blackjack room creation and joining. Rejoining a seat with a token belongs to the rooms task.

## 2026-12-21 · Turn 5

- Finished the interrupted room server and protocol changes. The initial `bun run check` and `bun run test` failed because tests still called the removed transport API. Updating those tests restored the original 17 passing tests.
- Added blackjack room creation, live public listings, joining by code and link, and a shared roster. A tab can reclaim its seat after refresh or reconnect. The host role passes to the oldest remaining seat, and disconnected seats and empty rooms expire after 60 seconds.
- Final `bun run check`, `bun run test` (25 tests) and `git diff --check` passed.
- `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` rebuilt successfully and passed 8 Chromium tests. Three contexts verified private sharing and host handover, and public listing updates and seat recovery. Reviewed the desktop, narrow and room screenshots. The existing Vite 3D chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. After startup, `curl -fsS` confirmed HTTP 200 for `/healthz` and `/`. A `node --input-type=module` WebSocket smoke test confirmed heartbeat and room-list replies.
- The first `git push origin main` was rejected because an owner update had advanced the remote. Fetched and merged that update without conflicts. The tested app files were identical after the merge.
- Next are host room settings and CPU seats, with owner input unnecessary.

## 2026-12-21 · Turn 6

- Started from a clean `main` with the owner-file restoration commit already present. The live service was healthy. Baseline `bun run check`, `bun run test` (25 tests) and `bun run e2e --workers=1` (8 tests and a build) passed.
- Hosts can rename waiting blackjack rooms, switch visibility and change the hand count. CPU seats share the seven-seat limit, and host handover goes to the next human. The room browser and roster update live.
- Final `bun run check`, `bun run test` (29 tests) and `git diff --check` passed.
- `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` rebuilt successfully and passed 9 Chromium tests. Three contexts verified settings, visibility, CPU seats and handover. Reviewed the refreshed room screenshot. Vite reported the existing 3D chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS` confirmed `/healthz` and `/`. A `node --input-type=module` smoke test verified the live client asset, WebSocket heartbeat, and settings and CPU changes in a private room.
- `git push origin main` and a non-thin retry were refused with `Git objects could not be verified`. `git fsck --full --strict --no-dangling` passed, as did a local fast-forward push with `receive.fsckObjects` enabled. The live app runs the local `main` build.
- Next is the shared blackjack rules engine. Publication is pending resolution of the GitHub push failure.

## 2026-12-21 · Turn 7

- Started from clean local `main`. Baseline `/healthz`, `bun run check`, `bun run test` (29 tests) and `bun run e2e --workers=1` (9 tests and build) passed.
- Added the shared six-deck blackjack engine with soft 17, 3:2 naturals, doubles, up to four hands per seat, negative balances and final standings for 5, 10, 15 or 20 rounds.
- Splits use equal card values and allow normal play on split aces. The shoe refreshes between rounds below 78 cards, and earlier discards cover a long round if needed. Tied scores share a place.
- `bun run check` initially caught unchecked array accesses and later a test-formatting issue. The final check, `bun run test` (56 tests) and `git diff --check` passed, including a 20-round match with seven seats.
- `bun run e2e --workers=1` ran `bun run build` successfully and passed 9 Chromium tests. The existing 3D chunk-size warning remains. Existing screenshots still depict the current UI.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS` confirmed `/healthz` and `/` after startup. A `node --input-type=module` smoke test confirmed the live client bundle and WebSocket heartbeat.
- The first `git push origin main` was rejected because the owner had advanced `main`. Ran `git fetch origin main` and `git merge --no-edit origin/main`. The merge introduced only the owner's `STEERING.md` update to the local build history. The push retry was refused with `Git objects could not be verified`.
- `git fsck --full --strict --no-dangling` passed. `git -c pack.window=0 push --no-thin origin main` returned the same refusal. The app files matched the tested commit after the merge, and `/healthz` still passed.
- Reordered `TASKS.md` for the owner's demo-first priorities. Next is server gameplay for the playable blackjack slice.

## 2026-12-21 · Turn 9

- Continued the interrupted blackjack changes on `main` from a healthy live service. The first `bun run e2e --workers=1` passed 9 of 10 tests. Fixed the gameplay test's comparison of dealer text across browsers.
- Added live dealer and player cards to the 3D table. Hosts can start a fixed-length blackjack game with humans. The server handles bets, hit, stand, double, dealer play, payouts and final standings. Refreshing preserves the seat and bet.
- `bun run check`, `bun run test` (59 tests) and `git diff --check` passed.
- `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` rebuilt successfully and passed 10 Chromium tests, including a full five-hand game with two players and a public-room observer. Reviewed the desktop, narrow and waiting-room screenshots. The existing 3D chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed `/healthz` after startup. A `node --input-type=module` smoke test checked the live page and bundle, WebSocket heartbeat and a five-hand private solo game.
- `git ls-remote --heads origin main` and the local ancestry check confirmed the previously blocked rules engine is on remote `main`. Next is CPU play and browser coverage for solo rooms.

## 2026-12-21 · Turn 10

- Started from clean `main` and a healthy service. Baseline `bun run check`, `bun run test` (59 tests) and `bun run e2e --workers=1` (10 tests and a build) passed.
- Blackjack hosts can start with zero to six CPUs. The server makes each CPU's wager and plays hit, stand or double after a 500 ms pause. CPU actions use the same rules as human actions and pending moves are cancelled when the last human leaves.
- `bun run check`, `bun run test` (62 tests) and `git diff --check` passed. Unit tests covered delayed CPU moves, payouts, host handover and timer cleanup.
- `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` rebuilt successfully and passed 13 Chromium tests. Solo hosts finished five hands with zero and three CPUs. Two human contexts saw the same CPU payout. Reviewed the updated room and gameplay screenshots. The existing Vite 3D chunk-size warning remains.
- `node ./node_modules/@playwright/test/cli.js test --workers=1 --repeat-each=2 --grep 'a solo host|two humans see'` passed all six runs.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS` confirmed `/healthz` and `/` after startup. A `node --input-type=module` smoke test verified the rebuilt client bundle, WebSocket heartbeat and all five hands with six CPUs.
- `git push origin main` and the non-thin retries were refused with `Git objects could not be verified`. `git fsck --full --strict --no-dangling` passed, and a fast-forward into a temporary bare clone with `receive.fsckObjects` enabled passed. The live app runs the verified local build.
- Next is the public `/debug` game list and one-click private rooms with CPUs seated.

## 2026-12-21 · Turn 12

- Finished turn 11's interrupted `/debug` work on `main`. The live landing page and `/healthz` were healthy at the start. One click starts a private five-hand blackjack room with three CPUs. Debug and regular rooms use separate WebSocket routes and stores.
- `bun run check`, `git diff --check` and `bun run test --reporter=dot` (64 tests) passed. `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` rebuilt successfully and passed 15 Chromium tests. Reviewed the two new debug screenshots and kept the updated home screenshots. The existing Vite chunk-size warning remains.
- Restarted `tabletop-arcade.service` with `systemctl --user restart` and checked `/healthz` with `curl -fsS` and startup retries. A `node --input-type=module` smoke test checked the debug page, client bundle, WebSocket heartbeat, private room with three CPUs and isolation from the regular endpoint.

## 2026-12-21 · Turn 13

- Finished the interrupted debug auto-play work on `main` and dropped unrelated regular-room screenshot refreshes. The live `/healthz`, `/` and `/debug` passed at the start.
- `bun run check`, `bun run test --reporter=dot` (65 tests), `git diff --check` and `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` (16 Chromium tests and build) passed for auto-play. Reviewed the auto-play screenshot. The existing Vite chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` and `curl -fsS` with startup retries passed. A `node --input-type=module` smoke test verified the live debug page, client bundle and auto-play toggle in a private room.
- `git push origin main` published the verified auto-play commit. `git merge-base --is-ancestor` confirmed the previously blocked CPU update is on remote `main`.
- Added debug-only presets for a playable pair of eights, an immediate dealer blackjack payout and the final hand. Loading a preset resets chips and pauses auto-play in the same room.
- `bun run check`, `bun run test --reporter=dot` (67 tests) and `git diff --check` passed for the presets. The first `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` passed 15 tests and found two scenario dropdown locator failures. After switching to the combobox's accessible name, the same command rebuilt and passed all 17 tests.
- Reviewed the refreshed debug screenshots and the new split-hand screenshot. Chromium verified the presets in two separate debug rooms and checked the control at 390 px.
- `node ./node_modules/@playwright/test/cli.js test tests/e2e/debug.spec.ts --workers=1 --repeat-each=2 --grep 'debug scenarios'` passed twice.
- Restarted `tabletop-arcade.service` with `systemctl --user restart` and confirmed `/healthz` with `curl -fsS` and startup retries. A `node --input-type=module` smoke test verified the live bundle, all three presets and rejection on the regular endpoint.
- Next is a copyable invite link that allows a second player to join a started debug room.

## 2026-12-21 · Turn 14

- Started from clean `main`. The live `/healthz`, `/` and `/debug` were healthy. Baseline `bun run check`, `bun run test --reporter=dot` (67 tests) and `bun run e2e --workers=1` (17 Chromium tests and a build) passed.
- Added a copyable debug invite. Guests can bet while betting is open, queue for the next hand after the deal or wait for a preset in a finished room. Refreshing restores their seat.
- `bun run check`, `bun run test --reporter=dot` (70 tests) and `git diff --check` passed. Unit tests cover active and pending guests, seat limits, rejoining, leaving, host controls and starting a new scenario after a finished game.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/debug.spec.ts --workers=1` passed all five debug tests and refreshed the debug room screenshots. Reviewed them, including the new shared-room screenshot. `bun run e2e --workers=1` rebuilt successfully and passed all 18 Chromium tests. The existing Vite bundle-size warning remains.
- Restarted the live service with `systemctl --user restart tabletop-arcade.service`. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed `/healthz`. A `node --input-type=module` smoke test checked the live invite page and bundle, seating, wagering and isolation from regular rooms.
- Next is the interactive home table.

## 2026-12-21 · Turn 15

- Started from clean `main` and healthy live `/healthz`, `/` and `/debug` routes. Baseline `bun run check`, `bun run test --reporter=dot` (70 tests) and `bun run e2e --workers=1` (18 Chromium tests and a build) passed.
- The home table supports bounded camera orbit, animated card flips, and dragging cards, chips and chip stacks. Quick releases slide across the felt. The home table resets on return from a room.
- `bun run check`, `bun run test --reporter=dot` (73 tests) and `git diff --check` passed. Unit tests cover felt bounds, release speed, friction and stopping at the rail.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/landing.spec.ts tests/e2e/preview-fallback.spec.ts --workers=1` rebuilt and passed six Chromium tests. One earlier run failed on exact screenshot equality across fresh WebGL contexts. The updated test checks the camera reset and card hit after returning home.
- Reviewed updated desktop and narrow screenshots and the new screenshot of a flipped card and moved chip.
- `bun run e2e --workers=1` rebuilt successfully and passed all 20 Chromium tests. The existing Vite bundle-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed `/healthz` after startup. A Chromium smoke test via `node --input-type=module` verified the live connection, card flip, and debug entry page.
- The first `git push origin main` was rejected because the owner had advanced remote `main` with full-screen 3D steering. `git fetch origin main` and `git merge --no-edit origin/main` integrated the owner update without conflicts.
- Reordered `TASKS.md` to put full-screen room overlays and the gameplay HUD first. The interactive home backdrop follows.

## 2026-12-21 · Turn 16

- Started from clean `main`. The live `/healthz`, `/` and `/debug` passed. Baseline `bun run check`, `bun run test --reporter=dot` (73 tests) and `bun run e2e --workers=1` (20 Chromium tests and build) passed.
- Regular and debug blackjack rooms now put the 3D scene behind viewport overlays. Waiting-room settings and the seat list scroll within the panel, Start game stays in view, and Debug tools opens a keyboard-accessible popover. The existing blackjack controls sit above scrollable hand details.
- An interrupted screenshot run left the isolated Playwright server running. After stopping it, `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/rooms.spec.ts tests/e2e/debug.spec.ts tests/e2e/preview-fallback.spec.ts --workers=1` rebuilt and passed all 15 tests. Reviewed the desktop and narrow room, play and debug screenshots.
- The first full `bun run e2e --workers=1` passed 21 tests and found one stale preview locator in the home-to-room test. Updated it to check the room canvas.
- `bun run check`, `git diff --check` and `bun run test --reporter=dot` (73 tests) passed. The repeated `bun run e2e --workers=1` rebuilt and passed all 22 Chromium tests. Vite emitted its existing bundle-size warning.
- Restarted with `systemctl --user restart tabletop-arcade.service`. `curl -fsS` with startup retries confirmed `/healthz`. A Chromium smoke check via `node --input-type=module` verified the live waiting overlay, betting and debug split preset.
- Next is the dedicated blackjack HUD for chips, totals, the active turn, timer and standings.

## 2026-12-21 · Turn 17

- Started from clean `main` and healthy live routes. Baseline `bun run check`, `bun run test --reporter=dot` (73 tests) and `bun run e2e --workers=1` (22 Chromium tests and build) passed.
- `git fetch --quiet origin main` and `git merge --ff-only origin/main` brought in two new owner updates that put the whole 3D table ahead of the remaining HUD and backdrop work.
- Placed the dealer and every occupied seat around the table, with seat-relative cameras, chip stacks, card fans, split hands, the shoe and trays. The table shows totals, results, whose turn it is and final standings.
- Opening cards travel from the shoe, and the dealer's hole card flips on reveal. The HUD keeps controls, the shared 30-second auto-stand clock and a toggle for accessible table text. Rejoining retains the server's deadline.
- The first HUD browser run passed 15 of 16 tests. Fixed a clipped timer and verified the timeout with `bun run e2e tests/e2e/debug.spec.ts --workers=1 --grep 'turn clock'`. The first whole-table run passed 19 of 23 tests. Fixed the clipped text view and missing label layer, then verified the two-room preset test.
- The next full `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` was terminated before reporting a result. Stopped its isolated server and split Chromium verification into three runs.
- Final `bun run check`, `bun run test --reporter=dot` (74 tests) and `git diff --check` passed.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/debug.spec.ts --workers=1` (6 tests) and `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/connection.spec.ts tests/e2e/landing.spec.ts tests/e2e/preview-fallback.spec.ts tests/e2e/rooms.spec.ts --workers=1` (17 tests) rebuilt and passed after spacing the narrow labels. Reviewed the refreshed table and standings screenshots. The existing Vite bundle-size warning remains.
- `systemctl --user restart tabletop-arcade.service` and `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`. A Chromium smoke test via `node --input-type=module` verified the live regular table, accessible text and debug split timer.
- Next is the animation queue for action cues, chip movements, payouts and discards.

## 2026-12-21 · Turn 19

- Finished Turn 18's interrupted blackjack animation changes on `main`. Live `/healthz`, `/` and `/debug` passed at the start.
- The table plays bets, shoe deals, action cues, split and double, the dealer reveal, payouts, collections and discards in order. Rejoining starts at the current state, with reduced motion and a fast debug setting supported.
- `bun run check`, `bun run test --reporter=dot` (78 tests) and `git diff --check` passed.
- `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` rebuilt and passed all 24 Chromium tests, including ordered playback across two contexts. Vite emitted its existing bundle-size warning.
- Screenshot review found the desktop standings could be captured during settlement. Added scene assertions before capture. `UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/rooms.spec.ts --workers=1 --grep 'same final standings|completes five hands with 3'` passed both tests. Reviewed the updated desktop and narrow shots.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`. A Chromium smoke check via `node --input-type=module` verified live regular betting and debug split playback.
- The home table now fills the viewport behind the nickname, create, join and public room menus. On narrow screens the menu scrolls independently, leaving the cards and chips accessible above it.
- The first home `bun run check` found CSS specificity and formatting issues. Final `bun run check`, `git diff --check` and `bun run test --reporter=dot` (78 tests) passed.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/landing.spec.ts tests/e2e/preview-fallback.spec.ts --workers=1` rebuilt and passed all eight tests. Reviewed the desktop, narrow and table-interaction screenshots.
- `bun run e2e --workers=1` rebuilt and passed all 25 Chromium tests for the home change and the existing room flows.
- Restarted `tabletop-arcade.service` again with `systemctl --user restart` and confirmed `/healthz` with the same `curl` retries. A Chromium smoke check via `node --input-type=module` verified the live narrow home overlay and private room creation.
- Next is clicking scene objects to bet and hit, with HUD and keyboard equivalents.

## 2026-12-21 · Turn 20

- Started from clean `main`. Live `/healthz`, baseline `bun run check`, `bun run test --reporter=dot` (78 tests) and `bun run e2e --workers=1` (25 Chromium tests) passed.
- Players can wager the HUD amount using their highlighted chips and hit using the active hand's cards after they settle. The HUD advertises `Alt+Shift+B` and `Alt+Shift+H`.
- The initial screenshot test found a race after resizing to a narrow viewport. Waited for the active hand to come into view before moving the pointer and verified the Debug tools popover dismisses without drawing a card.
- `bun run check`, `git diff --check`, `bun run test --reporter=dot` (78 tests) and `bun run build` passed. Vite emitted its existing bundle-size warning.
- `UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/blackjack-controls.spec.ts tests/e2e/preview-fallback.spec.ts --workers=1` passed all four tests. Reviewed the desktop and narrow screenshots for betting and hitting.
- `git fetch --quiet origin main` and `git merge --ff-only origin/main` integrated the owner's new CPU pacing and sound instructions. Updated the task order.
- Final `bun run e2e --workers=1` rebuilt and passed all 27 Chromium tests. Two browser contexts saw the same wagers from mouse and touch, and the split-hand test covered card and keyboard input.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after startup. A Chromium run via `node --input-type=module` verified betting on the live chips and hitting on the live cards.
- Next is server-paced CPU turns, followed by sound effects.

## 2026-12-21 · Turn 21

- Started from clean main. Live `/healthz`, baseline `bun run check`, `bun run test --reporter=dot` (78 tests) and `bun run e2e --workers=1` (27 Chromium tests) passed.
- The server now spaces CPU wagers and decisions, seat handoffs, the opening deal, dealer play and payouts. Results hold for two seconds after payouts, then the cards sweep away before the next hand.
- Added Normal and Fast debug auto-play. The fast animation setting now scales the whole room's pauses. The human countdown starts when the next player's controls are ready.
- An initial `bun run e2e --workers=1` rebuilt successfully and failed to load the new browser spec through a workspace alias. Fixed the spec import. Vite emitted its existing bundle-size warning.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/blackjack-motion.spec.ts --workers=1 --grep 'results hold'` passed in two contexts. Reviewed the desktop and narrow results shots.
- `git fetch --quiet origin main` and `git merge --ff-only origin/main` integrated the owner's optional auto-stand instruction. Queued it after sound effects.
- Final `bun run test --reporter=dot` (81 tests), `bun run check` and `git diff --check` passed.
- Final `bun run e2e --workers=1` rebuilt and passed 28 Chromium tests. A separate `bun run build` also passed.
- `UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/debug.spec.ts --workers=1 --grep 'watch all seats|debug seats restore|debug scenarios'` passed three tests. Reviewed the refreshed debug shots. The five-seat narrow results shot shows some existing label crowding.
- `systemctl --user restart tabletop-arcade.service` and `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`. A Chromium smoke test via `node --input-type=module` passed the speed selector, timed reveal, results hold and next hand.
- Next is recorded sound effects with volume and mute controls.

## 2026-12-21 · Turn 22

- Started from clean main. Live `/healthz`, `bun run check`, `bun run test --reporter=dot` (81 tests) and `bun run e2e --workers=1` (28 Chromium tests) passed.
- Added 20 recorded effects (37,552 bytes) and HUD mute and volume controls. Table sounds follow playback, the turn warning plays once, and refreshing restores settings without replaying the hand. Credits ship with the app.
- The initial unit run found three pacing assertions that omitted the new shuffle beat. Updated them and verified the hole card's flip cue plays only on reveal.
- The first targeted Playwright run passed four motion and fallback tests. The two sound tests exposed a scenario locator issue, and `bun run check` caught a test window type assertion. Corrected both and reran.
- `git fetch --quiet origin main` and `git merge --ff-only origin/main` integrated the owner's loop viewer and one-chip bet instructions. Queued the betting work after optional auto-stand.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/blackjack-sound.spec.ts --workers=1` passed both tests after extending the waits for normal-speed settlement. Reviewed the desktop and narrow screenshots.
- Final `bun run check`, `git diff --check` and `bun run test --reporter=dot` (81 tests) passed.
- Final `bun run e2e --workers=1` rebuilt the app and passed all 30 Chromium tests. Vite emitted its existing bundle-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after startup. The MP3 returned HTTP 200 and `audio/mpeg`. A live Chromium smoke test via `node --input-type=module` verified the recordings, credits, saved controls and split play while muted.
- Next is optional auto-stand, followed by one-chip wagers and rounded blackjack winnings.

## 2026-12-21 · Turn 23

- Started from clean main. Live `/healthz` and the home page responded. Baseline `bun run check`, `bun run test --reporter=dot` (81 tests) and `bun run e2e --workers=1` (30 Chromium tests) passed.
- Added optional 30-second auto-stand to blackjack room creation and pregame host settings. Debug hosts can opt in when creating a debug room. Untimed human turns become ready after the same table animations and wait for a move or seat expiry.
- The first unit run found that the seat-expiry test asserted readiness before the handoff animation. Advanced to the next scheduled update. The first static check also flagged checkbox selector specificity, which was corrected.
- `bun run check`, `git diff --check` and `bun run test --reporter=dot` (82 tests) passed. The tests cover a 60-second untimed wait, deadline preservation across rejoin and seat expiry in both modes.
- `UPDATE_SCREENSHOTS=1 bun run e2e` with the landing, rooms and debug specs filtered to room menus, settings, five hands, debug entry and the turn clock passed six tests. Reviewed the desktop and narrow settings and countdown screenshots.
- Final `bun run e2e --workers=1` rebuilt successfully and passed all 30 Chromium tests. Vite emitted its existing bundle-size warning.
- Two `UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test` runs refreshed earlier shots that showed the default timer. Five table and debug tests passed, and one sound test passed at normal speed with `TABLETOP_FAST_MOTION=0`.
- A standalone `bun run build` passed. After `systemctl --user restart tabletop-arcade.service`, `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` returned healthy once startup finished.
- A live Chromium smoke test via `node --input-type=module` verified active controls and refresh in both modes, then stood and completed the hand in each room.
- The first `git push origin main` was rejected because the owner advanced remote main. `git fetch --quiet origin main` and `git merge --no-edit origin/main` incorporated the two loop commits. The app sources matched the verified build, and live `/healthz` passed again.
- Next is one-chip wagers and rounded blackjack winnings.

## 2026-12-21 · Turn 24

- Started from clean main. Live `/healthz` and the home page responded. Baseline `bun run check`, `bun run test --reporter=dot` (82 tests) and `bun run e2e --workers=1` (30 Chromium tests) passed.
- Blackjack now accepts 1–100 whole-chip wagers. The tray, wagers and payouts show ivory one-chip pieces. CPU wagers still span 6–14 and can now be odd.
- Settlement, server snapshots and chip animations share the same rounded payout. Tests cover 1-, 5- and 7-chip blackjacks, an odd push, odd split and double wagers, and both players' balances through a payout.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/blackjack-controls.spec.ts --workers=1` passed both tests. Reviewed the updated desktop and narrow betting shots.
- A two-context Chromium test via `node --input-type=module` on a separate server with a fixed shoe loaded by `bun --preload` verified both balances before and after a 5-chip blackjack and a 1-chip regular win.
- The first full `bun run e2e --workers=1` passed 29 tests. The WebGL fallback test still expected an odd bet to be invalid. Updated it to reject 101 and submit 11 via the keyboard shortcut.
- Final `bun run check`, `git diff --check`, `bun run test --reporter=dot` (87 tests) and `bun run e2e --workers=1` (30 Chromium tests) passed.
- Standalone `bun run build` passed with the existing Vite bundle-size warning. After `systemctl --user restart tabletop-arcade.service`, `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`.
- A live Chromium smoke test via `node --input-type=module` placed a one-chip wager through the narrow HUD and finished the hand.
- Next is split in regular blackjack rooms.

## 2026-12-21 · Turn 25

- Started from clean `main`. Live `/healthz` and the home page responded. Baseline `bun run check`, `bun run test --reporter=dot` (87 tests) and `bun run e2e --workers=1` (30 Chromium tests) passed.
- Regular tables now offer Split on eligible hands and CPUs split aces and eights. Split wagers, the four-hand cap and settlement use the shared rules.
- Added a regular-room CPU unit test and a two-browser Playwright test on a separate server with a fixed opening shoe. The browsers see the same wagers, hand limit, wins and losses.
- The first `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/blackjack-split.spec.ts --workers=1` run passed. The narrow screenshot and follow-up geometry checks exposed overlapping totals. Staggered totals for three and four split hands and verified separation from both seats.
- After the layout correction, `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/blackjack-split.spec.ts --workers=1` passed. Reviewed the desktop and narrow regular-room screenshots.
- Final `bun run check`, `git diff --check`, `bun run test --reporter=dot` (88 tests) and `bun run e2e --workers=1` (31 Chromium tests) passed.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test` on the split, controls and motion specs, filtered to the three split tests with `--workers=1`, passed. The regular-room test ran at normal speed. Reviewed the refreshed narrow screenshots after waiting for the resized camera.
- Standalone `bun run build` passed with Vite's existing bundle-size warning. After `systemctl --user restart tabletop-arcade.service`, `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`. The service was active and the home page responded.
- A live Chromium smoke test via `node --input-type=module` passed after correcting its hand-count selector. It split an eligible hand in a regular room on the narrow HUD, verified the two matching wagers and left the room.
- Next is CPU personalities and human-like mistakes.

## 2026-12-21 · Turn 26

- Started from clean `main`. Live `/healthz` and the home page responded. Baseline `bun run check`, `bun run test --reporter=dot` (88 tests) and `bun run e2e --workers=1` (31 tests) passed.
- Added Cautious, Balanced and Bold opponents with distinct whole-chip wager ranges. They use multi-deck basic strategy with occasional personality-specific mistakes and show their style in the room, on the table and in Table text.
- The first static check found a CPU seat type narrowing error. Corrected it and formatted the new tests. Final `bun run check`, `git diff --check` and `bun run test --reporter=dot` (116 tests) passed, including a fixed-shoe two-client test of a bold hit and its payout.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/rooms.spec.ts` filtered to the narrow room, host controls and two CPU game tests passed before and after moving the style beside the seat name. The second run verified that all seven seat labels fit without overlap at 390 px.
- The full screenshot run and a sharded retry received SIGTERM. Closed their leftover test servers and reran `bun run e2e --workers=1` detached from the command session. All 31 Chromium tests passed, including both browsers seeing the cautious wager and payout.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test` on the motion and sound specs, filtered to the results hold and sound settings tests with `--workers=1`, passed both. Reviewed the desktop and narrow table screenshots.
- Standalone `bun run build` passed with the existing Vite bundle-size warning. After `systemctl --user restart tabletop-arcade.service`, `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`. The service was active and the home page responded.
- Live Chromium via `node --input-type=module` confirmed all three labels and wager ranges and finished a regular hand on a narrow screen.
- Next is a full game with two humans and CPUs through refresh, rejoin and host handover.

## 2026-12-21 · Turn 27

- Started from clean `main`. Live `/healthz` and the home page responded. Baseline `bun run check`, `bun run test --reporter=dot` (116 tests) and `bun run e2e --workers=1` (31 tests) passed.
- Added two-context Playwright coverage on a separate fixed-shoe server. Two humans and two CPUs complete five hands through an active-turn refresh and reconnect and see the same payouts and standings. A second test confirms the guest can start the next hand after the host leaves during their turn.
- The first static check found a callback return type error. The first targeted run found a dealer text comparison mismatch. Corrected both, then `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/blackjack-multiplayer.spec.ts --workers=1` passed both tests. Reviewed updated desktop and narrow standings screenshots.
- Final `bun run check`, `bun run test --reporter=dot` (116 tests) and `git diff --check` passed. `bun run e2e --workers=1` rebuilt with the existing Vite bundle-size warning and passed all 33 Chromium tests.
- After `systemctl --user restart tabletop-arcade.service`, `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`. The service was active and the home page responded.
- Next is the Blackjack polish pass. Some labels still crowd together in narrow guest views.

## 2026-12-21 · Turn 29

- Started on `main` with a healthy live app and an unfinished table change. The first `bun run e2e --workers=1` passed 31 tests and failed the guest chip tap and split label spacing checks. Kept the new label anchors and restored the established camera framing.
- Labels now move around one another and the persistent HUD while keeping their table anchors. Short landscape views use compact controls, and ellipsized nicknames leave the (you) marker visible.
- Added Playwright coverage for a full seven-seat table at 390 and 320 px and rotated to 568 × 320. The first rotated check found a label still covered by the HUD. After compacting the controls, `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1 --repeat-each=3 -g 'last seat at a full table'` passed all three runs.
- Final `bun run check`, `bun run test --reporter=dot` (116 tests) and `git diff --check` passed. `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1` rebuilt and passed all 34 Chromium tests.
- Standalone `bun run build` passed with the existing Vite bundle-size warning. `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/blackjack-motion.spec.ts tests/e2e/blackjack-split.spec.ts --workers=1 -g 'results hold|four-hand limit'` passed both tests. Reviewed the refreshed table and split screenshots.
- After `systemctl --user restart tabletop-arcade.service`, `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`. The service reported active and the served home page matched the built HTML via `cmp`.
- Next is Pool physics.

## 2026-12-21 · Turn 30

- Started from clean `main`. The live home page and `/healthz` responded. Baseline `bun run check`, `bun run test --reporter=dot` (116 tests) and `bun run e2e --workers=1` (34 Chromium tests) passed.
- Added shared 120 Hz Pool physics with swept ball and cushion contact, rounded pocket jaws, six pocket captures, sliding and rolling friction, draw, follow and cushion effects from side spin. The engine provides ordered, timed events for game rules and playback.
- `bun run test packages/shared/src/pool-physics.test.ts --reporter=dot` passed 18 tests, including a deterministic full-rack break. A seeded `bun -e` stress run settled all 192 shots within bounds and collision tolerance, with 6,916 contacts and 32 captures.
- The first post-change `bun run e2e --workers=1` passed 33 tests and failed the full-table Blackjack count after a CPU split added two labels. The test now derives the expected count from dealt hands and checks for clipping and overlaps. The targeted `bun run e2e tests/e2e/rooms.spec.ts --workers=1 --repeat-each=4 -g 'a narrow room keeps|last seat at a full table'` passed all eight runs.
- A `python3` comparison running the replay under `bun` and `node` found a byte-level difference with `Math.hypot`. After using squared lengths and square roots, all 5,400 snapshots matched. All 192 stress shots passed again in both runtimes, with 6,903 contacts and 32 captures.
- Final `bun run check`, `bun run test --reporter=dot` (134 tests) and `bun run build` passed. Vite emitted the existing bundle-size warning.
- The final `bun run e2e --workers=1` passed all 34 Chromium tests. `sha256sum` confirmed the final rebuild produced the same shipped JavaScript and HTML as the Playwright build.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`, the service was active, and `cmp` matched the served home page to the built HTML.
- Next is 8-ball and 9-ball rules, including fouls and ball-in-hand.

## 2026-12-21 · Turn 31

- Started from clean `main`. The live home page matched the built HTML and `/healthz` responded. Baseline `bun run check`, `bun run test --reporter=dot` (134 tests) and `bun run e2e --workers=1` (34 tests) passed.
- Added shared 8-ball for two players and 9-ball rotation for three to six. Both use the fixed-step physics to resolve turns, fouls, ball-in-hand, spotting and rack wins.
- The initial `bun run test packages/shared/src/pool-rules.test.ts --reporter=dot` found that a head-on 8-ball break sends only three object balls to cushions. The tests now cover that foul and a legal cut break. Documented whole-table ball-in-hand on break fouls, automatic pockets and the simplified 9-ball rotation.
- Final `bun run check`, `bun run test --reporter=dot` (157 tests) and `git diff --cached --check` passed. The new tests include physical breaks, rack wins and a scratch followed by cue placement.
- A seeded `python3` replay bundled with `bun build` ran in Bun and Node. All 1,095 shot results matched byte for byte, with 390 fouls, 414 pocket captures and 13 rack wins.
- `bun run e2e --workers=1` passed all 34 Chromium tests. Standalone `bun run build` passed with the existing Vite bundle-size warning. A SHA-256 comparison matched all 26 client and server runtime files to the Playwright build.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after the startup retry. The service was active and `cmp` matched the served home page to the built HTML.
- Next is Pool room integration and the first-person view for aiming and taking a shot.

## 2026-12-21 · Turn 32

- Started from clean `main`. Live `/healthz` responded. Baseline `bun run check`, `bun run test --reporter=dot` (157 tests) and `bun run e2e --workers=1` (34 tests) passed.
- Added public and private Pool rooms for two to six humans. The server chooses 8-ball or 9-ball, checks shot and placement intents against the current turn and revision, and publishes the settled table. Seats can rejoin, and the last player remaining wins by forfeit.
- Added a first-person cue camera, drag and keyboard aim, power, side and vertical spin, an overhead view, cue placement and accessible ball positions with angles.
- Focused checks caught a canvas that held its old height after a narrow resize, along with test assertions for listing casing and the shared module import. Corrected them.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/pool.spec.ts tests/e2e/landing.spec.ts --workers=1` passed all eight tests. Reviewed the refreshed landing and Pool screenshots.
- `bun run check`, `bun run test --reporter=dot` (159 tests) and `git diff --cached --check` passed.
- Final `bun run e2e --workers=1` passed all 36 Chromium tests. Standalone `bun run build` passed with the existing Vite chunk-size warning. SHA-256 checks matched all 28 client and server runtime files across both builds and the service rebuild.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after a startup retry. The service was active and `cmp` matched the served home page to the tested build.
- Next is shared playback of each Pool shot for the shooter and the rest of the room.

## 2026-12-21 · Turn 33

- Started from clean `main`. Live `/healthz`, `bun run check`, `bun run test --reporter=dot` (159 tests) and `bun run e2e --workers=1` (36 tests) passed before changes.
- Pool now records the server's shot at 60 Hz and plays it from overhead for every seat. Shooting and cue placement are locked until the result arrives. Refreshing resumes the shot from its current point, and reduced motion shows resting positions immediately.
- The first `bun run e2e tests/e2e/pool.spec.ts --workers=1` passed the previous two tests and timed out finding the new test's Power slider. After fixing the locator, `bun run e2e tests/e2e/pool.spec.ts --workers=1 --repeat-each=3 -g 'same server frames'` passed all three runs, including a refresh mid-shot.
- A seeded `bun -e` check matched the settled state of all 128 recorded shots to the rules result. A local Bun WebSocket check delivered all 70,169 bytes of the largest tested playback payload.
- `bun run build` passed with the existing Vite chunk-size warning. `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/pool.spec.ts --workers=1 -g 'same server frames'` passed at normal speed. Reviewed refreshed desktop and narrow playback screenshots after adjusting the overhead camera to clear the room HUD.
- Final `bun run check`, `bun run test --reporter=dot` (162 tests) and `bun run e2e --workers=1` (37 tests) passed. `git diff --cached --check` passed.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after a startup retry. The service was active, `cmp` matched the served home page to the built HTML, and `sha256sum` matched all 28 runtime files to the Playwright build.
- Next is Air hockey server simulation and client smoothing.

## 2026-12-21 · Turn 34

- Started from clean `main`. Live `/healthz`, `bun run check`, `bun run test --reporter=dot` (162 tests) and `bun run e2e --workers=1` (37 tests) passed before changes.
- Added two-human Air hockey rooms with a 60 Hz server simulation, speed-limited mallets, swept contacts, goals and first-to-seven scoring. The match pauses for reconnect and ends by forfeit on departure or seat expiry.
- Added an overhead 3D rink with drag and keyboard mallet controls, local mallet prediction and interpolation of the puck and opponent at 20 server updates per second.
- A focused `bun run check` found a scoreboard tuple typing error. The first test run after adding rally IDs also caught an older fixture missing that field. Corrected both and verified that inputs from an earlier rally are rejected.
- A seeded replay bundled with `bun build` matched under Bun and Node after serializing the results as JSON. It covered 768,000 steps and 2,958 goals with no non-finite or escaped positions.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/air-hockey.spec.ts --workers=1` passed and refreshed both screenshots. Two browser contexts saw the same puck and goal, retained the score after refresh and resolved a forfeit.
- Final `bun run check`, `bun run test --reporter=dot` (172 tests) and `git diff --cached --check` passed.
- `bun run e2e --workers=1` passed all 38 browser tests. `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts --workers=1` also passed.
- `bun run build` passed with the existing Vite chunk-size warning. After `systemctl --user restart tabletop-arcade.service`, `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`. The service was active, `cmp` matched the home page and `sha256sum --check` matched all 29 runtime files to the Playwright build.
- Next is the first-person camera, pointer-locked mallet and push shot.

## 2026-12-21 · Turn 35

- Started from clean `main`. Live `/healthz`, `bun run check`, `bun run test --reporter=dot` (172 tests) and `bun run e2e --workers=1` (38 tests) passed before changes.
- Air hockey now starts behind each player's own goal. Click the rink or Lock mouse for relative mouse control, then click to push and press Escape to release. Arrow keys, Space, touch drag and the Push shot button are also supported.
- The server applies a six-tick forward lunge with a per-seat cooldown. Pushes transfer velocity through the existing puck contacts and reset with the rally.
- Focused tests caught timing assumptions about puck velocity and recovery. Playwright caught Escape being handled only while the rink had focus, and repeated runs exposed duplicate room names in the test. Corrected all three.
- `bun run check`, `bun run test --reporter=dot` (175 tests) and `bun run e2e tests/e2e/air-hockey.spec.ts --workers=1 --repeat-each=3` passed.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts --workers=1` passed. Reviewed both screenshots and confirmed both seats saw the same push and goal. Verified secondary controls, refresh and forfeit in the same test.
- `bun run e2e --workers=1` passed all 38 tests after a SIGTERM interrupted the first run and the leftover test servers were stopped.
- `bun run build` passed with the existing Vite chunk-size warning. `systemctl --user restart tabletop-arcade.service` succeeded and `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz`. The service was active, `cmp` matched the served HTML and Air hockey assets, and `sha256sum` matched all 29 runtime files to the tested build.
- `git diff --cached --check` passed. Next is an Air hockey CPU opponent with solo Playwright coverage.
- The initial `git push origin main` was rejected as non-fast-forward after two owner commits landed. `git fetch origin main` and `git merge --no-commit origin/main` brought them in without conflicts or changes to the tested app sources.
- After the merge, `bun run check`, live `/healthz` and the served HTML comparison passed again.

## 2026-12-21 · Turn 36

- Started from clean `main`. Live `/healthz`, `bun run check` and `bun run test --reporter=dot` (175 tests) passed. Baseline `bun run e2e --workers=1` built successfully, then passed 37 tests and failed the Pool cue-placement check.
- The Pool test now waits for the placement view to render before clicking the canvas. `node ./node_modules/@playwright/test/cli.js test tests/e2e/pool.spec.ts --workers=1 --repeat-each=4 -g 'two players aim and shoot'` passed four runs against the baseline build.
- Air hockey hosts can fill the second seat with a medium CPU. It tracks the puck with a delay, aims off center, moves below the human speed limit, and resumes the same play after reconnect.
- `bun run check` and `bun run test --reporter=dot` (180 tests) passed. Tests cover CPU reaction, speed, shots, back-rail recovery, rejoin and room cleanup.
- The first full Playwright run after the CPU change was interrupted by SIGTERM. Stopped its leftover test servers before retrying.
- `node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts --workers=1 --repeat-each=3` passed six tests before tightening CPU resume behavior. `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts --workers=1 -g 'a solo Air hockey host'` passed and produced the reviewed desktop setup and narrow match screenshots.
- The final `bun run e2e --workers=1` rebuilt the app and passed all 39 tests. The build reported the existing Vite chunk-size warning.
- `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts --workers=1` passed both Air hockey tests against the final build.
- A `bun -e` sweep displaced the puck in 66 of 68 stationary starting positions. At the two extreme back corners, the rails and mallet could pin the puck. Added a follow-up task.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after a startup retry. The service was active, `cmp` matched the served HTML and rink bundle, and `sha256sum --check` matched all 29 runtime files to the tested build.

## 2026-12-21 · Turn 37

- Started from clean `main`. Live home and `/healthz` returned HTTP 200. Baseline `bun run check`, `bun run test --reporter=dot` (180 tests) and `bun run e2e --workers=1` (39 tests) passed.
- A puck that barely moves in any back corner for 1.5 seconds now triggers a center face-off. Both seats keep their score, get the same restart message, and resume with centered pieces. The server rejects input from the previous rally.
- `bun run check` and `bun run test --reporter=dot` passed with 186 tests. A `bun -e` CPU sweep cleared all 324 stationary starts across the four corners by face-off.
- The first fast Playwright run missed the brief banner and the first normal run selected a countdown frame. The test now records the banner as it appears and checks the first streaming frame after the countdown.
- `node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts --workers=1 --repeat-each=3 -g 'corner stall'` passed three times. Both contexts saw the shot stall, matched the resumed state and saw the next goal.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts --workers=1 -g 'corner stall'` passed. Reviewed the desktop and narrow face-off screenshots.
- Final `bun run e2e --workers=1` passed all 40 tests. `bun run build` succeeded with the existing Vite chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry. The service was active, `cmp` matched the served HTML and rink bundle, and `sha256sum --check` matched all 29 runtime files to the tested build.
- `git diff --cached --check` passed. The current task list is complete.

## 2026-12-21 · Turn 38

- Started from clean `main` at `c72608f`. `git fetch origin main` confirmed both refs matched. The live home and `/healthz` returned HTTP 200.
- `bun run check` and `bun run test --reporter=dot` passed all checks and 186 unit tests.
- `bun run e2e --workers=1` rebuilt the app and passed all 40 Playwright tests. The build reported the existing Vite chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry.
- `sha256sum --check` matched all 29 runtime files to the tested build. `cmp` matched the served HTML. A `node --input-type=module` Playwright smoke check rendered the live desktop and narrow landing pages and confirmed WebSocket connection.
- The task list is complete. This turn updates the status and verification records.

## 2026-12-21 · Turn 39

- Started from clean `main` at `93b5fa5`. `git fetch origin main` and `git rev-list --left-right --count HEAD...origin/main` confirmed both refs matched. The live home and `/healthz` returned HTTP 200.
- `bun run check` and `bun run test --reporter=dot` passed all checks and 186 unit tests.
- `bun run e2e --workers=1` rebuilt the app and passed all 40 Playwright tests. The build reported the existing Vite chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry. `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 29 runtime files to the tested build. Two `node --input-type=module` checks matched all 28 served client files to the build and confirmed the live desktop and narrow landing pages rendered and connected over WebSocket.
- All tracked tasks are complete. This turn updates the verification and status records.

## 2026-12-21 · Turn 40

- Started from clean `main` at `4532f0b`. `git fetch origin main` and `git rev-list --left-right --count HEAD...origin/main` confirmed both refs matched. The live home and `/healthz` returned HTTP 200.
- `bun run check` and `bun run test --reporter=dot` passed all checks and 186 unit tests.
- `bun run e2e --workers=1` rebuilt the app and passed all 40 Playwright tests. The build reported the existing Vite chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry. `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 29 runtime files to the tested build. A `node --input-type=module` comparison matched all 28 served client files to the build.
- The first live Playwright smoke check sampled the canvas before it resized. A `node --input-type=module` retry waited for full-viewport sizing and verified desktop and narrow rendering and WebSocket connection.
- All tracked tasks are complete, with no active blockers. This turn updates the verification and status records.

## 2026-12-21 · Turn 41

- Started from clean `main` at `0c2e198`. Live home and `/healthz` returned HTTP 200. Baseline `bun run check`, `bun run test --reporter=dot` (186 tests), and `bun run e2e --workers=1 --reporter=dot` (40 tests) passed.
- The first `git push origin main` was rejected with `fetch first` because the owner pushed new priorities. `git fetch origin main` and `git merge --no-edit origin/main` integrated that update. The retry pushed `1b510a1`.
- Pool hosts can add medium CPUs for 8-ball and 9-ball. CPUs take breaks, place the cue with ball in hand, pause to think and vary aim, power and spin. CPU shots use the same server playback as human shots.
- An initial `bun run test --reporter=dot` exposed an unreliable straight 8-ball break. A cut break improved it, and the rack completion tests no longer require a foul. Final `bun run check` and `bun run test --reporter=dot` passed with 191 tests.
- A seeded `bun -e` simulation reached a winner in all 150 CPU racks, at most 30 shots each. The CPU made 46 of 50 legal 8-ball breaks and 100 of 100 legal 9-ball breaks.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/pool.spec.ts --workers=1 -g 'medium CPU|same CPU turn'` passed both scenarios. Reviewed desktop setup and narrow playback screenshots.
- One final suite attempt was interrupted by SIGTERM. Stopped its leftover test servers and reran `bun run e2e --workers=1 --reporter=dot`. The rebuild succeeded with the existing Vite chunk-size warning and all 42 Playwright tests passed.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry, and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 29 runtime files to the tested build. Two `node --input-type=module` checks matched all 28 served client files and verified desktop and narrow rendering and WebSocket connection.
- Pool and air hockey debug rooms are next. No owner action is needed.

## 2026-12-21 · Turn 42

- Started from clean `main` at `a2e49cf`. Baseline `bun run check`, `bun run test --reporter=dot` (191 tests) and live `/healthz` passed. `git fetch origin main` confirmed both refs matched.
- Added private one-click 8-ball, 9-ball and air hockey debug rooms with presets, two CPU speeds and copyable invites. Guests take CPU seats. Leaving returns the seat to a CPU while a human remains.
- Fixed a UUID type inference error and a Playwright helper that used an array method outside the configured TypeScript target. Final `bun run check` passed, and `bun run test --reporter=dot` passed 197 tests, including full all-CPU 8-ball and 9-ball racks.
- A `bun -e` simulation took the 8-ball preset through 100 all-CPU runs and reached a winner in one shot each time. Air hockey CPU matches reached a winner from all three presets.
- `bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed all 45 tests. The existing Vite chunk-size warning remains.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/debug.spec.ts --workers=1 -g 'one click|pool debug|air hockey debug'` passed four tests before and after the narrow air hockey layout fix. Reviewed the updated menu and desktop and narrow room screenshots.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed `/healthz` after one startup retry, and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 29 runtime files. A `node --input-type=module` comparison matched all 28 served client files and the debug route. A live Chromium smoke retry corrected a case-sensitive test locator and verified both debug rooms and their WebSocket.
- Next is the full-screen `/debug` menu and removal of the home link. No owner action is needed.

## 2026-12-21 · Turn 43

- Started from clean `main` at `8405597`. `git fetch origin main` confirmed both refs matched. The live home, `/debug` and `/healthz` returned HTTP 200.
- Baseline `bun run check`, `bun run test --reporter=dot` (197 tests) and `bun run e2e --workers=1 --reporter=dot` (45 tests) passed.
- Moved the `/debug` picker and invite screen into the home menu's full-screen 3D layout and removed the home link. The shared camera frames the table above the narrow menu.
- While moving the camera, a missing import caused `bun run check` and two focused browser cases to fail. Restored the import. Final `bun run check` and `bun run test --reporter=dot` passed with 197 tests.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/debug.spec.ts tests/e2e/landing.spec.ts tests/e2e/preview-fallback.spec.ts --workers=1 --reporter=dot -g 'debug game menu fills|room menus overlay|short viewport|keeps dragged cards|debug menu starts'` passed seven tests. Reviewed desktop and narrow menu screenshots. The regenerated narrow home screenshot matched the existing file.
- `bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed all 48 Playwright tests. The existing Vite chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry, and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 29 runtime files. A `node --input-type=module` smoke check matched all 28 served client files and both entry routes, then verified the live home menu and a narrow pool debug room launch and return over `/debug/ws` in Chromium.
- Next is the first-class Single player and Multiplayer home choice. No owner action is needed.

## 2026-12-21 · Turn 44

- Started from clean `main` at `c409c94`. Live `/healthz`, baseline `bun run check`, `bun run test --reporter=dot` (197 tests) and `bun run e2e --workers=1 --reporter=dot` (48 tests) passed.
- The home menu now opens with Single player and Multiplayer. Solo blackjack, pool and air hockey start immediately in private server rooms, with refresh recovery and an Exit game action.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{landing,rooms,air-hockey,pool}.spec.ts --workers=1 --reporter=dot -g 'play menus overlay|short viewport|solo host completes|single-player'` passed five cases. Two blackjack cases timed out on the Hands selector.
- Switched the Hands selector to its accessible role. `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{rooms,landing}.spec.ts --workers=1 --reporter=dot -g 'solo host completes|keeps dragged cards'` passed all three cases. Reviewed all eight updated screenshots.
- Final `bun run check` and `bun run test --reporter=dot` passed with 207 unit tests. `bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed 51 tests, including all three solo games and a fresh 9-ball rack with all-CPU play. The existing Vite chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed `/healthz` after startup and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched 29 runtime files. A `node --input-type=module` smoke check matched all 28 served client files and both entry routes, then verified desktop pool rejoin and exit, the narrow room browser and narrow solo air hockey in Chromium.
- `git fetch origin main` and `git merge --ff-only origin/main` picked up owner steering at `eba487d`. The pool aim guide is tracked alongside the in-scene cue controls.
- The first `git push origin main` was rejected with `fetch first`. `git fetch origin main` found a second owner steering update at `46a04e7`. `git merge --no-commit origin/main` merged it cleanly and the task list now includes air hockey CPU recovery and speed tuning, and pool shot cameras. Next is standings-aware blackjack CPU betting.

## 2026-12-21 · Turn 45

- Started from clean `main` at `0c83855`. `git fetch origin main` confirmed both refs matched. Baseline live `/healthz`, `bun run check`, `bun run test --reporter=dot` (207 tests) and `bun run e2e --workers=1 --reporter=dot` (51 tests) passed.
- Blackjack CPUs now bet from pre-hand chip totals and raise wagers as the leader pulls away and hands run out. Cautious leaders protect their lead. A trailing CPU aims for sole first place on the last hand if the leader's score holds, up to 100 chips.
- The first `bun run test --reporter=dot` found a room test still expecting fixed wagers in later hands. Updated those assertions to check legal single wagers and retained the exact opening bets. Sorted imports after Biome flagged them. Final `bun run check` and `bun run test --reporter=dot` passed with 216 tests.
- The scripted server game produced cautious wagers of 4, 8, 14, 26 and 93 chips as the human pulled ahead. A `bun -e` arithmetic check passed all 1,024 combinations of minimum and maximum rolls for the browser scenario.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/blackjack-multiplayer.spec.ts --workers=1 --reporter=dot` passed both tests. Two browser contexts saw the last-hand bets hit the 100-chip cap and the exact catch-up target. Reviewed the new betting screenshots and refreshed standings, desktop and narrow.
- Final `bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed all 51 Playwright tests. The existing Vite chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed `/healthz` after one startup retry and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 29 runtime files to the tested build. A `node --input-type=module` smoke check matched 28 served client files and both entry routes, then verified a CPU wager and exit in narrow solo blackjack over the live WebSocket.
- `git fetch origin main` and `git merge --ff-only origin/main` picked up the owner steering at `8fa8a64`. The optional solo nickname with the default "Me" is next, ahead of the scoreboards. No owner action is needed.

## 2026-12-21 · Turn 46

- Started from clean `main` at `9b80233`. Live home, `/debug` and `/healthz` were healthy. Baseline `bun run check`, `bun run test --reporter=dot` (216 tests) and `bun run e2e --workers=1 --reporter=dot` (51 tests) passed.
- Solo setup shows a gray “Me” placeholder and seats a blank name as “Me”. Typing a solo nickname saves it in browser storage. Playwright verified both seat names, recall after reload and the required multiplayer field.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/landing.spec.ts --workers=1 --reporter=dot -g 'play menus overlay|solo nickname|remembers a typed nickname'` passed all four cases. Reviewed both refreshed solo setup screenshots.
- Final `bun run check`, `bun run test --reporter=dot` (216 tests) and `bun run e2e --workers=1 --reporter=dot` (53 tests) passed. E2E rebuilt the app. The existing Vite chunk-size warning remains.
- `git fetch origin main` and `git merge --ff-only origin/main` picked up owner steering at `1a45d4b` and `361222e`. Pool shot summaries and per-situation camera choices are tracked in `TASKS.md`. Next is the compact scoreboard in each game.
- `systemctl --user restart tabletop-arcade.service` succeeded, `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed `/healthz` after one startup retry, and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched 29 runtime files to the tested build. A `node --input-type=module` smoke check matched 28 served client files and `/debug`, then verified the default seat and saved nickname in live narrow Chromium.

## 2026-12-21 · Turn 47

- Started from clean `main` at `2439afb`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check`, `bun run test --reporter=dot` (216 tests) and `bun run e2e --workers=1 --reporter=dot` (53 tests) passed.
- Added compact scoreboards for all three games. Blackjack ranks current balances and totals open bets. Pool shows groups or the rotation target, turn and pocketed balls. Air hockey shows both scores together.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{blackjack-multiplayer,pool,air-hockey,debug}.spec.ts --workers=1 --reporter=dot -g 'scoreboards rank|CPU wagers chase|two players aim|8-ball pool debug|single-player pool|two browsers see the same CPU turn|both Air hockey seats see the goal|both Air hockey seats resume'` passed eight cases.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{blackjack-split,debug}.spec.ts --workers=1 --reporter=dot -g 'split|8-ball pool debug'` passed two cases. Screenshot review caught a clipped blackjack column heading and an obscured pool ball in narrow overhead view. Widened the column and adjusted the overhead framing around the HUD.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{blackjack-multiplayer,blackjack-split}.spec.ts --workers=1 --reporter=dot` passed four cases, including row slides, reduced motion and split wagers seen in two browsers. `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{pool,debug}.spec.ts --workers=1 --reporter=dot -g 'pool debug|Pool shot|8-ball|9-ball'` passed nine cases. Reviewed the desktop and narrow scoreboards.
- The first full `bun run e2e --workers=1 --reporter=dot` passed 52 tests and failed two. The scoreboard crowded blackjack labels at 320×568. The air hockey debug test still looked inside the score panel for a separate win banner. Compacted the blackjack panel on cramped screens, placed wider labels first within each priority, and updated the debug test to verify the banner and score.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{rooms,debug,blackjack-multiplayer,blackjack-split}.spec.ts --workers=1 --reporter=dot -g 'the last seat|air hockey debug presets|CPU wagers chase|two regular-room players'` passed four cases. A second blackjack screenshot run across `{rooms,blackjack-multiplayer,blackjack-split}.spec.ts` passed four cases and checked that all column headings fit in short landscape.
- Stopped an in-progress full rerun after screenshot review found partly clipped landscape controls. Reduced landscape row height. `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/rooms.spec.ts --workers=1 --reporter=dot -g 'the last seat'` passed and verified the controls were fully in view.
- Final `bun run check`, `bun run test --reporter=dot` (217 tests), `git diff --check` and `bun run e2e --workers=1 --reporter=dot` (54 tests) passed. Playwright's build completed with the existing Vite chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry. `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 29 runtime files. A `node --input-type=module` smoke check matched 28 served client files and both entry routes, then opened all three scoreboards in narrow Chromium. Next is the pool rails and pocket housings.

## 2026-12-21 · Turn 48

- Started from clean `main` at `4d46df7`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check`, `bun run test --reporter=dot` (217 tests) and `bun run e2e --workers=1 --reporter=dot` (54 tests) passed.
- Replaced the separate rail blocks and flat pocket marks with a continuous wood frame, beveled cushions and six recessed pockets. Geometry tests check the open approaches and the wood behind every pocket against the shared table dimensions.
- The first `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{pool,debug}.spec.ts --workers=1 --reporter=dot -g 'pool|8-ball|9-ball|Pool shot'` received SIGTERM after two tests. The next attempt found the leftover test servers, which were stopped. The rerun refreshed desktop and narrow views and passed eight of nine tests. The ninth exposed fixed screenshot coordinates that shifted with the HUD.
- The first `bun run check` with the pixel assertions flagged possibly undefined RGB values. Added defaults and sampled relative to the detected table edges. `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/debug.spec.ts --workers=1 --reporter=dot -g '8-ball pool debug' --repeat-each=2` passed twice, including all six visible housings and the shared corner-pocket win. Reviewed all 13 pool screenshots.
- Final `bun run check`, `git diff --check`, `bun run test --reporter=dot` (223 tests) and `bun run e2e --workers=1 --reporter=dot` (54 tests) passed. Playwright rebuilt the app with the existing Vite chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry, and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 29 runtime files to the tested build. A `node --input-type=module` smoke check matched 28 served client files and both entry routes. The first two browser attempts had incorrect selectors for the game picker and exit destination. The corrected run rendered both narrow pool views and returned to solo setup.
- Next is in-scene pool power, spin and cue-ball placement with the shared first-contact guide. No owner action is needed.

## 2026-12-21 · Turn 49

- Started from clean `main` at `31da0b8`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` (223 tests) passed. The baseline full Playwright run received SIGTERM after 22 cases.
- Added cue pull and release, an in-scene spin dot, and cue-ball drags that preview legality and commit on release. Kept the HUD controls and adjusted the narrow aiming view so the cue can be grabbed above the controls.
- The browser uses shared physics for the first-contact guide. The server relays human aim at a bounded rate and publishes the planned CPU shot during its think pause. Shot requests still determine playback.
- `bun run test packages/shared/src/pool-physics.test.ts --reporter=dot` passed 23 tests. `bun run test packages/server/src/rooms.test.ts --reporter=dot` passed 59. Static checks caught a test type narrowing issue, which was corrected.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{pool,debug}.spec.ts --workers=1 --reporter=dot -g 'Pool|pool|8-ball|9-ball'` passed all ten selected cases. Two browsers rendered both legal and foul guides. Chromium exercised cue and spin drags and touch placement, and screenshots were refreshed and reviewed.
- Final `git diff --check`, `bun run check` and `bun run test --reporter=dot` passed (229 unit tests). The first full Playwright run on the change received SIGTERM, so the leftover test servers were stopped and the command was repeated in a detached session.
- The detached `bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed all 55 tests. The existing Vite chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 30 runtime files to the tested build. A `node --input-type=module` smoke check matched 29 served files and both entry routes. Narrow Chromium rendered both pool views, placed and shot the cue ball, received the CPU aim and returned to solo setup.
- Next is recording pool ball spin for playback and checking that light and shadows stay fixed. No owner action is needed.

## 2026-12-21 · Turn 50

- Started from clean `main` at `baaa1e7`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` (229 tests) passed.
- Integrated angular velocity over each physics sweep. Pool replays send signed rotations with the ball positions, and settled balls retain their poses. Spotted cue-ball markings make the rotation visible, with contact shadows aligned to the fixed table light.
- Early checks exposed outdated unit assertions and an unchanged spectator frame in demand rendering. Added the redraw and verified the changed cue spots with steady cloth pixels.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{pool,debug}.spec.ts --workers=1 --reporter=dot -g 'Pool|pool|8-ball|9-ball'` received SIGTERM on the attached run. Stopped the leftover test servers. The detached run refreshed 14 screenshots and passed 10 of 11 tests. The break can pocket the first object ball, so the test now checks rotation on a surviving object ball.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'same server frames|steady cloth shadow' --repeat-each=2` passed all four runs. Reviewed the screenshots. Pixel sampling with `python` and `magick` confirmed the cue shadow projected to the expected side of the ball in both overhead views.
- The first full `bun run e2e --workers=1 --reporter=dot` passed 55 of 56 tests and exposed overlapping blackjack payout labels at 568×320. A separate Playwright server with a scripted shoe via `bun --preload` reproduced the failure.
- Compact labels and a smaller placement gap passed the scripted deal but failed three of six random deals. Put the short-landscape room tools in one row to free space above and below the scoreboard. The test now checks the result labels and guest controls after payout. The scripted deal passed again and refreshed both blackjack screenshots.
- Final `bun run check`, `bun run test --reporter=dot` (232 tests) and `git diff --check` passed.
- `bun run e2e tests/e2e/rooms.spec.ts --workers=1 --reporter=dot -g 'the last seat' --repeat-each=6` passed all six deals after the HUD change.
- Final `bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed all 56 tests. The existing Vite chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed `/healthz` after one startup retry, and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 30 runtime files to the tested build. A `node --input-type=module` smoke check matched 29 served files and `/debug`. Narrow Chromium played a live spinning-cue shot and returned to solo setup. Next is shared pool shot summaries. No owner action is needed.

## 2026-12-21 · Turn 51

- Started from clean `main` at `42187fc`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` (232 tests) passed.
- Pool sends the same shot summary to every client with the replay. Normal play holds the summary for 2.5 seconds, then opens the next turn and keeps the last three shots in the scoreboard. Fast debug playback uses an 800 ms hold. Escaped object balls are spotted and reported as fouls.
- The first `bun run test --reporter=dot` flagged an off-table fixture that hit a cushion and a stale expected next turn after a departure. Corrected both. Summary tests cover clean pots, scratches, wrong-ball fouls, group assignment, wins on the 8 and 9, reconnects and CPU pacing.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{pool,debug}.spec.ts --workers=1 --reporter=dot -g "two players aim and shoot|8-ball pool debug|same CPU turn"` passed three cases. Reviewed the desktop and narrow cards and the narrow history.
- The first full `bun run e2e --workers=1 --reporter=dot` passed all 56 cases. A live `node --input-type=module` browser smoke check then caught the Shoot button clipped at 568×320 after cue placement. Placed the controls beside the scoreboard and compacted the buttons. Stopped an intermediate rerun while finishing the layout.
- `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g "two players aim and shoot"` passed with the entire Shoot and Table text buttons in view at 568×320. Reviewed the short-landscape screenshot.
- Final `git diff --check`, `bun run check`, `bun run test --reporter=dot` (241 tests) and `bun run e2e --workers=1 --reporter=dot` (56 tests) passed. Playwright rebuilt the app with the existing Vite chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry. `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 30 runtime files. A final `node --input-type=module` smoke check matched 29 served files and both entry routes. Two browsers saw the same foul and history with holds of 2,414 ms and 2,500 ms. Cue placement, Shoot and Table text fit at 568×320.
- Next is synchronized pool playback after a camera flight and a half-second hold.

## 2026-12-21 · Turn 52

- Started from clean `main` at `bbca194`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` (241 tests) passed.
- Pool now schedules a 650 ms overhead camera flight and a 500 ms hold before movement. Browser heartbeat samples map the shared server deadlines to local monotonic clocks. Human and CPU shots share the schedule, including on rejoin. Fast motion uses 280 ms and 180 ms.
- The first normal-speed Playwright runs exposed a clock mock that shifted the timing reference and a HUD assertion too tight for software WebGL. The test now skews only the wall clock, verifies the exact server hold, and delays the spectator's replay snapshot by 160 ms.
- The first `bun run e2e --workers=1 --reporter=dot` passed 55 of 56 tests and caught a cue grab using a stale camera projection after switching views. The projection now updates immediately for reduced motion and live aim adjustments.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g "same server frames" --repeat-each=2` passed both cases on the final camera. Reviewed the four updated hold and playback screenshots.
- The repository build briefly served the new client to the previous live WebSocket server. Stopped the intermediate suite, restored the baseline artifacts from a `git archive` build, and verified the live HTML and heartbeat. Cleared the stopped suite's listeners and ran the final suite in an isolated copy.
- In the isolated copy, `bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g "cue and spin drags" --repeat-each=3` passed all three cases.
- The first isolated full run passed 55 of 56. Chromium delayed the display of the fast hold despite correct wire timestamps. Kept exact wire assertions and measured the displayed duration at normal speed. The isolated `bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g "same server frames" --repeat-each=4` passed all four cases.
- Final `git diff --check`, `bun run check` and `bun run test --reporter=dot` passed (242 unit tests). The isolated `bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed all 56 cases. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed `/healthz` after one retry, and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `sha256sum --check --quiet` matched all 30 runtime files. The live `node --input-type=module` smoke check matched 29 served files and `/debug`. Two browsers showed their rolling indicators 1 ms apart. Captured frames showed the cloth throughout the flight, a still hold and moving balls after it.
- Tabs opened before deployment need a refresh for the new replay protocol. Next is saved Classic, Immersive and Custom camera choices.

## 2026-12-21 · Turn 53

- Started from clean `main` at `d019cc5`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` passed (242 tests).
- Added browser-saved Classic, Immersive and Custom pool cameras. Follow tracks the cue, the first ball hit and then another rolling ball. Stay holds the current view. Camera settings can be changed between replays, and Immersive flies to the next shooter's view after a clean shot.
- The first static check caught unchecked replay array reads. Added guards and tested target selection through first contact, a pocket and rest. Final `bun run check`, `bun run test --reporter=dot` (254 tests) and `git diff --check` passed.
- The first normal-speed camera capture passed and showed the followed ball drifting to the frame edge. Dampened the camera's heading around the tracked ball. `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'camera presets' --repeat-each=2` passed both runs.
- An expanded normal-speed screenshot run passed three of four tests. The debug test's 5-second placement wait expired during the summary, so the test now allows 10 seconds for the full sequence.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{pool,debug}.spec.ts --workers=1 --reporter=dot -g 'two players aim and shoot|camera presets|same server frames|8-ball pool debug'` passed all four tests. Reviewed the desktop and narrow menu, Follow and Stay views, overhead hold, summary and landscape controls.
- The attached full Playwright run received SIGTERM. Stopped its leftover test servers and reran `bun run e2e --workers=1 --reporter=dot` detached in the isolated checkout. Its `bun run build` passed with the existing Vite chunk-size warning, and all 57 tests passed.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one startup retry, and `systemctl --user is-active tabletop-arcade.service` returned `active`.
- `diff -qr` matched the live client and server build directories to the tested artifacts. A Node smoke check matched 29 served files and `/debug`, and both WebSocket endpoints answered heartbeat.
- Next is slowing air hockey and measuring rally and peak puck speeds. No owner action is needed.

## 2026-12-21 · Turn 54

- Started from clean `main` at `fcdaea6`. Live `/healthz`, home and `/debug` responded. Baseline `bun run check` and `bun run test --reporter=dot` (254 tests) passed.
- Air hockey now caps the puck at 4.25 m/s, transfers less speed on strikes and pushes, and loses about 36% of free-glide speed in one second. The cap preserves separation from a moving mallet even on an oblique hit.
- Scratch `bun measure.js` and `bun extended-measure.js` advanced normal-speed room matches at 60 Hz and sampled puck speeds from 0.05 m/s upward. Three scripted matches against the CPU went from median speeds of 5.60–6.79 m/s and an 8.50 m/s peak to 1.40–2.17 m/s and a 4.25 m/s peak. All-CPU play went from 4.19 to 1.62 m/s median and 6.18 to 4.03 m/s peak. The four tuned matches finished in 47–131 seconds.
- The first tuning pass softened passive rebounds and left the CPU's opening short of goal. Revised contact response to soften the moving mallet's contribution. Added unit coverage for free glide, hit and push speeds, and clearance at the cap.
- The first normal-speed Playwright run passed all four hockey matches, including the two-browser speed and face-off checks. Its debug case exposed a stale sudden-death winner expectation, which was adjusted to match the new rally.
- Final `bun run check` and `bun run test --reporter=dot` passed (256 tests). In an isolated copy, `UPDATE_SCREENSHOTS=1 TABLETOP_FAST_MOTION=0 bun run e2e tests/e2e/{air-hockey,debug}.spec.ts --workers=1 --reporter=dot -g 'air hockey'` rebuilt the app and passed all five tests.
- Scratch `node capture-rally.mjs` used the normal-speed test server and held the first CPU shot on a broadcast frame. Captured and reviewed desktop and narrow rally screenshots.
- Isolated `bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed all 57 tests. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after a startup retry. `systemctl --user is-active` returned `active`, home and `/debug` returned HTTP 200, and `diff -qr` matched both live build directories to the tested artifacts.
- Next is CPU recovery behind the mallet and along the rails. No owner action is needed.

## 2026-12-21 · Turn 55

- Started from clean `main` at `61fb4d8`. Live `/healthz`, home and `/debug` responded. Baseline `bun run check` and `bun run test --reporter=dot` passed (256 tests).
- The air hockey CPU takes a lane around a puck behind it, gets back toward goal and drives or banks the puck up-table. It guards deeper and reads near-term side-rail bounces, with a 200 ms reaction delay, 2.55 m/s mallet speed limit and imperfect aim. A puck pinned against both rails still gets a face-off.
- Scratch `bun defense.ts` replayed 3,280 shots that would score against a mallet held clear of goal. The CPU saved 2,480, up from 2,467. Scratch `bun simulate.ts match` ended 7–6 in 68.78 seconds at normal speed.
- `bun run check`, `bun run test --reporter=dot` (263 tests) and `git diff --check` passed. Unit tests cover all four corners, side and end rails, a loose puck behind the CPU, and an incoming bank shot.
- The first isolated build dropped dependency files through a broad copy exclude. After narrowing the exclude to workspace output, `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/air-hockey.spec.ts --workers=1 --reporter=dot -g 'gets back and clears' --repeat-each=3` built and passed all six cases. Captured and reviewed desktop and narrow recovery screenshots.
- In the isolated copy, `TABLETOP_FAST_MOTION=0 bun run e2e tests/e2e/{air-hockey,debug}.spec.ts --workers=1 --reporter=dot -g 'air hockey'` rebuilt the app and passed all seven normal-speed cases.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` confirmed live `/healthz` after one retry. `systemctl --user is-active` returned `active`, home and `/debug` returned HTTP 200, and `diff -qr` matched the live server and client builds to the tested artifacts.
- The first isolated `bun run e2e --workers=1 --reporter=dot` passed 58 of 59 cases. The pool spectator retained an intermediate spin value. A two-browser burst of spin messages reproduced the failure against the original server with `bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'cue and spin drags'`.
- The pool aim relay now sends the latest queued edit at the throttle deadline and drops stale updates after a shot starts. The fake-clock unit test covers coalescing and invalidation. `bun run check` and `bun run test --reporter=dot` passed (263 tests).
- The first normal-speed spin test passed the relay assertion and timed out at the existing 5-second wait for placement. After allowing the full replay and summary, `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'cue and spin drags' --repeat-each=3` passed all three cases. Captured desktop and narrow pool spin screenshots.
- The isolated `bun run e2e --workers=1 --reporter=dot` rerun rebuilt the fixed app and passed all 59 cases. It used the original, shorter placement wait, while the three normal-speed runs used the longer wait. Vite emitted its existing chunk-size warning.
- After the pool fix, the service restart and health check passed again, and `diff -qr` matched both live build directories to the final tested artifacts. Next is the air hockey overhead camera. No owner action is needed.

## 2026-12-21 · Turn 56

- Started from clean `main` at `5952a0d`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` passed (263 tests).
- Added an independent overhead view for each air hockey player, with first-person as the default. The HUD toggle and V shortcut raise the camera in 0.6 seconds. Reduced-motion browsers switch immediately. Both seats see their own goal at the bottom of the rink.
- The first browser trials caught two test assumptions: the mallet stops at the rail, and the rink's focus outline changes when using the keyboard. After correcting those assertions, the test exposed lost keyboard focus at a face-off. The rink now keeps focus through the serve, and V works whenever the mouse is locked.
- `bun run check`, `bun run test --reporter=dot` (268 tests) and `git diff --check` passed. The new unit tests verify framing and seat orientation across portrait and landscape viewports.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{air-hockey,debug}.spec.ts --workers=1 --reporter=dot -g '[Aa]ir hockey'` rebuilt the app and passed all seven cases. The two-browser match switched cameras independently, scored using the locked mouse and verified touch and keyboard movement. Captured and reviewed first-person and overhead screenshots in both layouts.
- A detached full-suite launch exited before the runner started. The isolated foreground `bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed all 59 cases. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry, and `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live server and client build directories to the tested artifacts. `curl -fsS` and `cmp` matched the served home page, `/debug` and the air hockey scene bundle to the build.
- Next is modeling individual blackjack cards and chips and animating their moves. No owner action is needed.

## 2026-12-21 · Turn 57

- Started from clean `main` at `7d1dd46`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` passed (268 tests).
- The blackjack shoe and discard pile render individual card models. Sequential deal and sweep frames change each pile count, and authoritative counts restore the piles on refresh and reset them on reshuffle.
- Wagers, doubled and split wagers, returned stakes, payouts and collections move individual colored chips with staggered launches. The server waits for the final chip before advancing the table sequence.
- Initial checks identified stale timing assertions and test shoes that returned cards without consuming them. The fixtures consume from the shoe and the timing tests cover the stagger. Screenshot review caught flicker on thin card faces, fixed with a depth offset.
- Final `bun run check`, `bun run test --reporter=dot` (270 tests) and `git diff --check` passed.
- Isolated `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/blackjack-{multiplayer,motion}.spec.ts --workers=1 --reporter=dot -g 'both seats see cards leave|same ordered split|results hold stay in sync'` built and passed all three cases. Two browser seats observed individual chip transfers, a growing discard pile and the current pile state after a refresh. Reviewed desktop and narrow screenshots.
- The first full-suite process received SIGTERM. A transient user service reran isolated `bun run e2e --workers=1 --reporter=dot` and passed all 60 tests. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service`, the live `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` health check, and `systemctl --user is-active` passed. `diff -qr` matched both live build directories to the tested artifacts. `curl -fsS` and `cmp` matched the served home page, `/debug` and the blackjack scene bundle.
- The first `git push origin main` was rejected because remote `main` advanced. `git fetch origin main` and `git merge --no-ff --no-commit origin/main` integrated the owner's steering commit `c4b662e`. The incoming commit changes only steering.
- Next is the pool cue ball emblem and Immersive as the default for players without a saved camera choice. No owner action is needed.

## 2026-12-21 · Turn 58

- Started from clean `main` at `d2f5eb2`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` passed (270 tests).
- Replaced the cue ball’s dots with a single warm-gray diamond that turns with the simulated spin. The break pose puts the mark beside the strike point. Immersive is the default for browsers without a saved preset, and all three saved presets still load.
- The first `bun run check` found unchecked pixel array indexes. The initial normal-speed screenshot run passed two of three tests. Its color threshold missed the cue emblem in shadow, so the pixel assertion now checks the cue ball’s shaded tones.
- Final `bun run check`, `bun run test --reporter=dot` (276 tests) and `git diff --check` passed.
- Isolated `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'defaults to Immersive|cue ball emblem|cue and spin drags|same server frames in three browsers'` rebuilt the app and passed all four cases. Reviewed desktop and narrow captures in aim, Shooter’s view and Follow.
- In a transient user service, isolated `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1 --reporter=dot` rebuilt the app and passed all 60 cases. Refreshed the pool gameplay screenshots, including overhead. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry, and `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live server and client builds to the tested artifacts. `curl -fsS` and `cmp` matched the served home page, `/debug` and pool scene bundle.
- Next is the table models and blackjack seating. No owner action is needed.

## 2026-12-21 · Turn 59

- Started from clean `main` at `a1d8aef`. Live home, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` passed (276 tests).
- Enlarged the blackjack table, spread out all seven seats and added printed wagers, suit artwork and rail trim. Adjusted the cameras for the larger table and verified labels and scene controls on desktop and narrow screens.
- Added cast pool pocket caps and a layered cabinet. Added recessed, color-coded air hockey goals, air-hole markings and rounded rails. Tests check pool pocket clearance and the air hockey goal colors from both seats.
- An initial isolated `UPDATE_SCREENSHOTS=1 bun run e2e` run across the rooms, controls, landing, debug and air hockey specs passed eight selected cases. Screenshot review caught desktop blackjack rim clipping. Widened the view and recalibrated scene clicks.
- Final `bun run check`, `bun run test --reporter=dot` (287 tests) and `git diff --check` passed.
- Isolated `UPDATE_SCREENSHOTS=1 bun run e2e --workers=1 --reporter=dot` built and passed all 60 cases. Then reused the pool pocket extrusions across live aim updates.
- Isolated `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/{pool,air-hockey,blackjack-multiplayer,blackjack-motion}.spec.ts --workers=1 --reporter=dot` with six selected multiplayer cases built and passed. Reviewed updated desktop and narrow screenshots for all three games.
- The next full run passed 59 of 60 and exposed an intermittent air hockey corner-recovery fixture failure. Scratch `bun bank-broadcast.ts` found a bank that cleared in all 357 simulated broadcast and input timing combinations.
- Isolated `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/air-hockey.spec.ts --workers=1 --reporter=dot -g 'gets back and clears' --repeat-each=3` passed all six runs and refreshed both recovery screenshots. The final isolated `bun run e2e --workers=1 --reporter=dot` rebuilt and passed all 60 cases. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched both live build directories to the tested artifacts. `curl -fsS` and `cmp` matched live home, `/debug` and all three scene bundles.
- Next is the home game picker and camera flights. No owner action is needed.

## 2026-12-22 · Turn 60

- Started from clean `main` at `e7f5fbc`. The live home page, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` passed (287 tests).
- The Play picker selects Blackjack, Pool or Air hockey for both the 3D backdrop and the selected game in solo and multiplayer setup.
- One camera flies between the tables and follows the browser's reduced-motion setting. Reused the game models and kept the interactive Blackjack backdrop.
- The first targeted Playwright run passed all 12 cases. Screenshot review found cropped Pool and Air hockey tables, so the camera was pulled back and centered.
- `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/landing.spec.ts tests/e2e/preview-fallback.spec.ts --workers=1 --reporter=dot` rebuilt the revised app in isolation and passed all 12 cases. Reviewed the desktop and narrow captures for all three games.
- `bun run check`, `bun run test --reporter=dot` (290 tests) and `git diff --check` passed.
- Isolated `bun run e2e --workers=1 --reporter=dot` in a transient user service rebuilt the app and passed all 61 tests. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `curl -fsS` and `cmp` verified the served home page, `/debug` and four scene bundles. The full-suite runner produced different client bundle hashes. A foreground `bun run build` reproduced the targeted browser build, and `diff -qr` matched both live build directories to it.
- A live `node --input-type=module` Playwright smoke check rendered all three tables and opened Single player setup with Air hockey selected.
- Next are the interactive home playgrounds. No owner action is needed.

## 2026-12-22 · Turn 61

- Started from clean `main` at `e791159`. The live home page, `/debug` and `/healthz` responded. Baseline `bun run check` and `bun run test --reporter=dot` passed (290 tests).
- The first isolated full `bun run e2e --workers=1 --reporter=dot` run ended early. A detached retry passed 66 of 67 and exposed overlapping labels for narrow four-hand Blackjack. Focused `--repeat-each=3` and a five-run baseline probe both reproduced it.
- The baseline probe showed that the label observer sometimes mounted before the label layer existed. Attached it from the DOM component and added a browser assertion that the labels have been positioned.
- On the fix alone, `bun run check`, `bun run test --reporter=dot` (290), and isolated `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/blackjack-split.spec.ts --workers=1 --reporter=dot --repeat-each=5` passed. Reviewed the refreshed desktop and narrow split screenshots.
- Added client-side home playgrounds with a dealable deck, stackable chips, pool cue shots and ball tosses, and two draggable air hockey mallets. Pool and Air hockey use the shared physics.
- The first isolated `bun install --frozen-lockfile` exceeded the temporary filesystem quota and passed on disk. Corrected a unit-test edit, a browser connection assertion and two chip hit points after the initial checks caught them.
- Isolated `TABLETOP_FAST_MOTION=0 UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/home-playgrounds.spec.ts tests/e2e/landing.spec.ts tests/e2e/preview-fallback.spec.ts --workers=1 --reporter=dot` rebuilt and passed all 18 cases. Reviewed refreshed desktop and narrow home screenshots.
- Combined `bun run check`, `bun run test --reporter=dot` (295), and `git diff --check` passed.
- The final isolated `bun run e2e --workers=1 --reporter=dot` rebuilt and passed all 67 tests, including the six desktop and narrow playground cases without WebSockets. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live builds to the tested artifacts. `curl -fsS` and `cmp` matched home, `/debug`, and the scene bundles. A live Playwright smoke check via `node` exercised all three backdrops and opened Air hockey solo setup.
- The task queue is complete. Follow the next owner steering and triage any regressions first.

## 2026-12-22 · Turn 62

- Started from clean `main` at `c63f4fe`, matching remote `main`. All tasks are checked off and owner steering has no new work.
- `bun run check` and `bun run test --reporter=dot` passed. All 295 unit tests passed.
- `bun install --frozen-lockfile` and `bun run e2e --workers=1 --reporter=dot` ran in an isolated checkout. The latter rebuilt all packages and passed all 67 Playwright cases. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry. The service reported `active`.
- `diff -qr` matched both live build directories to the tested build. `curl -fsS` and `cmp` verified the live home and debug pages and four scene bundles.
- A live Playwright smoke check via `node --input-type=module` confirmed that all three playgrounds render, the app connects, and the Air hockey solo menu opens.
- `git diff --check` passed. The queue is complete. New owner steering sets the next priority.

## 2026-12-22 · Turn 63

- Started from clean `main` at `c973c84`, matching remote `main`. All tasks remain checked off. The live home page, `/debug` and `/healthz` responded.
- `bun run check` and `bun run test --reporter=dot` passed. All 295 unit tests passed.
- `bun install --frozen-lockfile` and `bun run e2e --workers=1 --reporter=dot` ran in an isolated checkout. The latter rebuilt all packages and passed all 67 Playwright cases. Vite emitted its existing chunk-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry. The service reported `active`.
- `diff -qr` matched the live client and server builds to the tested builds. A live `node --input-type=module` check matched both served pages and four scene bundles byte for byte.
- The live Chromium smoke check connected over WebSocket, rendered all three playgrounds and opened Air hockey solo setup.
- `git diff --check` passed. The next priority comes from owner steering.

## 2026-12-22 · Turn 64

- Started from clean `main` at `16dc582`. `git ls-remote origin refs/heads/main` confirmed the remote matched. All tasks remain complete. The live home page, `/debug` and `/healthz` responded.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In an isolated checkout, `bun install --frozen-lockfile` succeeded and `bun run e2e --workers=1 --reporter=dot` rebuilt all packages and passed all 67 Playwright tests. Vite emitted its existing bundle-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry, and `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live client and server builds to the tested builds. A live `node --input-type=module` check matched both served pages and four scene bundles byte for byte.
- The live Chromium smoke check connected over WebSocket, rendered all three playgrounds and opened Air hockey solo setup.
- `git diff --check` passed. The task queue is complete. New owner steering sets the next priority.

## 2026-12-22 · Turn 65

- Started from clean `main` at `3f34085`. `git ls-remote origin refs/heads/main` confirmed the remote matched. The live home page, `/debug` and `/healthz` responded.
- The task queue is complete. Confirmed that `a1d8aef` shipped the latest steering for the cue-ball emblem and Immersive by default, with unit coverage and refreshed screenshots.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In an isolated checkout, `bun install --frozen-lockfile` and `bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt every package and passed all 67 Playwright tests. Vite emitted its existing bundle-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry, and `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live client and server builds to the tested builds. A live `node` smoke script matched the served home and debug pages and all 11 assets byte for byte.
- Corrected the smoke script to expect the solo setup after exiting a game. The rerun passed. Chromium connected, rendered every home playground and followed a solo pool break with the default Immersive preset.
- `git diff --check` passed. New owner steering sets the next priority.

## 2026-12-22 · Turn 66

- Started from clean `main` at `489a6e7`. `git ls-remote origin refs/heads/main` confirmed the remote matched. The live home page, `/debug` and `/healthz` responded. The task queue is complete.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- The scratch clone hit a disk quota. Used `git archive HEAD` to create an isolated source copy on a different filesystem, where `bun install --frozen-lockfile` passed.
- `bun run e2e --workers=1 --reporter=dot` in the isolated copy rebuilt every package and passed all 67 Playwright tests. Vite emitted its existing bundle-size warning.
- In the isolated copy, `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'same server frames|defaults to Immersive|emblem turn'` passed all three cases at normal speed, including the 500 ms hold and three-browser replay synchronization.
- `systemctl --user restart tabletop-arcade.service` passed. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live client and server builds to the isolated build. `node --input-type=module` matched the served home and debug pages and all 31 static assets byte for byte.
- `node live-smoke.mjs` passed against the live service. Narrow Chromium connected, rendered all three playgrounds, followed a solo pool break in Immersive and returned to solo setup.
- `git diff --check` passed. New owner steering sets the next priority.

## 2026-12-22 · Turn 67

- Started from clean `main` at `1c295a9`. `git ls-remote origin refs/heads/main` confirmed the remote matched. The live home page, `/debug` and `/healthz` responded. All tasks are complete.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In an isolated copy from `git archive HEAD`, `bun install --frozen-lockfile` and `bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt all packages and passed all 67 Playwright tests. The existing Vite bundle-size warning remains.
- `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts tests/e2e/blackjack-motion.spec.ts tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'corner stall|dealer reveal, payouts|same server frames'` passed all three multiplayer timing cases.
- `systemctl --user restart tabletop-arcade.service` passed. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live client and server builds to the isolated build. The scratch `node live-assets.mjs` check matched the served home and debug pages and all 31 static assets byte for byte.
- The scratch `node live-smoke.mjs` check passed. Narrow Chromium connected, rendered all three playgrounds, followed a solo Pool break in Immersive through the shot summary and returned to solo setup.
- `git diff --check` passed. New owner steering sets the next priority.

## 2026-12-22 · Turn 68

- Started from clean `main` at `87f29ab`. `git ls-remote origin refs/heads/main` confirmed the remote matched. The live home page, `/debug` and `/healthz` returned 200. The task queue was complete.
- In an isolated copy from `git archive HEAD`, `bun install --frozen-lockfile` and `bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt every package and passed all 67 Playwright tests.
- The normal-speed 9-ball CPU test timed out after five seconds while the break summary was visible. Updated the test to wait for both browsers to record the completed break before expecting CPU playback.
- `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts tests/e2e/connection.spec.ts tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'locked mouse can move|reconnects while another|same CPU turn and playback'` passed all three cases on rerun.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests. `bun run e2e tests/e2e/pool.spec.ts --workers=1 --reporter=dot` rebuilt every package and passed all nine Pool tests. Vite emitted its existing bundle-size warning.
- `systemctl --user restart tabletop-arcade.service` passed. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry, and `systemctl --user is-active` returned `active`.
- `diff -qr` matched both live builds to the isolated builds, and the scratch `node live-assets.mjs` check matched the two served pages and all 31 static assets byte for byte.
- The scratch `node live-smoke.mjs` check passed. Narrow Chromium rendered all home tables and the debug menu and connected to both WebSocket endpoints.
- `git diff --check` passed. New owner steering sets the next priority.

## 2026-12-22 · Turn 69

- Started clean on `main` at `a43996b`, matching `git ls-remote origin refs/heads/main`. The home page, `/debug` and `/healthz` responded. The task queue is complete.
- After `bun install --frozen-lockfile`, the first isolated `bun run e2e --workers=1 --reporter=dot` passed 66 tests. The 8-ball debug test failed when the CPU pocketed the 8 and scratched. Updated it to check the shared summary, winner and recent-turns entry for either outcome.
- Rebuilt a scratch server with fixed CPU rolls and ran `node ./node_modules/@playwright/test/cli.js test tests/e2e/debug.spec.ts --workers=1 --reporter=dot -g '8-ball pool debug'` for both a clean pot and a scratch. Both passed in two browser contexts.
- The second full run passed the 8-ball test and 65 others. The unseeded all-CPU 9-ball rack was still going at 70 seconds. Moved that test to an isolated Playwright server with seeded rack and CPU choices.
- `bun run e2e tests/e2e/debug.spec.ts --project=pool-autoplay --workers=1 --reporter=dot` passed. Playwright `--list` confirmed the full suite still has 67 tests.
- `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/debug.spec.ts tests/e2e/pool.spec.ts tests/e2e/blackjack-motion.spec.ts --workers=1 --reporter=dot -g '8-ball pool debug|same CPU turn and playback|dealer reveal, payouts|fresh 9-ball rack'` passed all four cases.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` passed live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched both live builds to the isolated builds. The scratch `node live-smoke.mjs` passed after correcting its Game label selector. It matched both served pages and all 31 assets, rendered all home playgrounds, followed a solo Pool break into Recent turns and connected to the debug menu.
- The final `bun run e2e --workers=1 --reporter=dot` rebuilt every package and passed all 67 Playwright tests. Vite emitted its existing bundle-size warning.
- `git diff --check` passed. New owner steering sets the next priority.

## 2026-12-22 · Turn 70

- Started clean on `main` at `ecbd1c2`, matching `git ls-remote origin refs/heads/main`. The live home page, `/debug` and `/healthz` responded. The task queue is complete.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- The first `git archive HEAD` extraction hit the temporary filesystem quota. Removed the incomplete copy and retried in a fresh work directory on the disk filesystem.
- In the isolated copy, `bun install --frozen-lockfile` and `bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt all packages and passed all 67 tests. Vite emitted its existing bundle-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live client and server build files to the isolated builds. After correcting the Game selector in the scratch script, `node live-smoke.mjs` matched both served pages and all 31 assets byte for byte and checked all three solo games and the debug menu in narrow Chromium without page errors.
- `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts tests/e2e/blackjack-motion.spec.ts tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'corner stall|dealer reveal, payouts|same server frames|same CPU turn and playback'` passed all four tests.
- `git diff --check` passed. New owner steering sets the next priority.

## 2026-12-22 · Turn 71

- Started clean on `main` at `5c87b6b`, matching `git ls-remote origin refs/heads/main`. The task queue is complete. Live `/`, `/debug` and `/healthz` returned 200.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In an isolated copy from `git archive HEAD`, `bun install --frozen-lockfile` and `bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt all packages and passed all 67 Playwright tests. Vite emitted its existing bundle-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry, and `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live shared, server and client builds to the isolated builds. The scratch `node verify-live-assets.mjs` matched both served HTML routes and all 31 static assets byte for byte.
- `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/preview-fallback.spec.ts tests/e2e/landing.spec.ts tests/e2e/blackjack-multiplayer.spec.ts --workers=1 --reporter=dot -g 'without WebGL|camera flies|when the active host leaves'` passed all five tests.
- The scratch `node verify-live-menus.mjs` rendered all three home tables and the debug menu in narrow Chromium, confirmed both connections and captured zero page errors.
- `git diff --check` passed. New owner steering sets the next priority.

## 2026-12-22 · Turn 72

- Started clean on `main` at `90b6521`, matching `git ls-remote origin refs/heads/main`. The task queue is complete. Live `/`, `/debug` and `/healthz` returned 200.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In an isolated `git archive HEAD` copy, `bun install --frozen-lockfile` and `bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt all packages and passed all 67 Playwright tests. Vite emitted its existing bundle-size warning.
- `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts tests/e2e/blackjack-controls.spec.ts tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'locked mouse can move|click or tap their own chips|cue and spin drags|defaults to Immersive'` passed all four tests.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry, and `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live shared, server and client builds to the isolated builds. The scratch `node verify-live.mjs` matched both served HTML routes and all 31 static assets byte for byte.
- The live browser check rendered the three home tables, confirmed the solo, public room and debug menus and both WebSocket connections, and captured zero page errors in narrow Chromium.
- `git diff --check` passed. New owner steering sets the next priority.

## 2026-12-22 · Turn 73

- Started clean on `main` at `35205d0`, matching `git ls-remote origin refs/heads/main`. The task queue is complete. Live `/`, `/debug` and `/healthz` returned HTTP 200.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In a clean `git archive HEAD` copy, `bun install --frozen-lockfile` and the build stage of `bun run e2e --workers=1 --reporter=dot` passed. The first Playwright launch hit a temporary-filesystem quota while writing its transform cache.
- `TMPDIR="$PWD/runtime-tmp" bun run e2e --workers=1 --reporter=dot` rebuilt all packages and passed all 67 Playwright tests. Vite emitted its existing bundle-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live shared, server and client builds to the isolated builds. The scratch `TMPDIR="$PWD/runtime-tmp" node verify-live.mjs` matched both HTML routes and all 31 static assets byte for byte.
- The same live check rendered all three home tables in narrow Chromium, verified the solo, public room and debug menus and both WebSocket connections, and captured zero page errors.
- `TMPDIR="$PWD/runtime-tmp" TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/landing.spec.ts tests/e2e/blackjack-motion.spec.ts tests/e2e/pool.spec.ts tests/e2e/air-hockey.spec.ts --workers=1 --reporter=dot -g 'camera flies|dealer reveal, payouts|same server frames|corner stall'` passed all four cases.
- `git diff --check` passed. New owner steering sets the next priority.

## 2026-12-22 · Turn 74

- Started clean on `main` at `854e911`, matching `git ls-remote origin refs/heads/main`. The task queue is complete. Live `/`, `/debug` and `/healthz` returned HTTP 200.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In a clean `git archive HEAD` copy, `bun install --frozen-lockfile` and `TMPDIR="$PWD/runtime-tmp" bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt all packages and passed all 67 Playwright tests. Vite emitted its existing bundle-size warning.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live shared, server and client builds to the isolated builds. After correcting two selectors in the scratch script, `TMPDIR="$PWD/runtime-tmp" node verify-live.mjs` matched both served HTML routes and all 31 static assets byte for byte.
- The same smoke check rendered all three home tables and verified their solo menus, the public room browser and the debug menu in desktop and narrow Chromium without page errors.
- `TMPDIR="$PWD/runtime-tmp" TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/connection.spec.ts tests/e2e/rooms.spec.ts tests/e2e/debug.spec.ts --workers=1 --reporter=dot -g 'reconnects while another|share a private room|keeps their seat through reconnect and refresh|copied debug link seats a second human'` passed all four tests.
- `git diff --check` passed. No new owner decision is needed. New steering sets the next priority.

## 2026-12-22 · Turn 75

- Started clean on `main` at `4acd28e`, matching `git ls-remote origin refs/heads/main`. The task queue is complete. Live `/`, `/debug` and `/healthz` returned HTTP 200.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In a clean `git archive HEAD` copy, `bun install --frozen-lockfile` and `TMPDIR="$PWD/runtime-tmp" bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt all packages and passed all 67 Playwright tests in 7.7 minutes. Vite emitted its existing bundle-size warning.
- `TMPDIR="$PWD/runtime-tmp" UPDATE_SCREENSHOTS=1 TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/home-playgrounds.spec.ts tests/e2e/landing.spec.ts --workers=1 --reporter=dot -g 'deals and flips|breaks and racks|lets either mallet|camera flies'` passed all seven connected playground and camera checks. The captures stayed in the isolated checkout.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live shared, server and client builds to the isolated builds. The scratch `TMPDIR="$PWD/runtime-tmp" node verify-live.mjs` matched both served HTML routes and all 31 static assets byte for byte.
- The same smoke check rendered all three home tables and verified their solo menus, the public room browser and the debug menu in desktop and narrow Chromium without page errors.
- `git diff --check` passed. No owner decision is needed. New steering sets the next priority.

## 2026-12-22 · Turn 76

- Started clean on `main` at `559bbd4`, matching `git ls-remote origin refs/heads/main`. The task queue is complete. Live `/`, `/debug` and `/healthz` returned HTTP 200.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In a clean `git archive HEAD` copy, `bun install --frozen-lockfile` and `TMPDIR="$PWD/runtime-tmp" bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt all packages and passed all 67 Playwright tests in 7.6 minutes. Vite emitted its existing bundle-size warning.
- `TMPDIR="$PWD/runtime-tmp" TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/blackjack-motion.spec.ts tests/e2e/pool.spec.ts tests/e2e/air-hockey.spec.ts tests/e2e/connection.spec.ts --workers=1 --reporter=dot -g 'dealer reveal, payouts|same server frames|defaults to Immersive|corner stall|reconnects while another'` passed all five cases.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`.
- `diff -qr` matched the live shared, server and client builds to the isolated builds. The scratch `TMPDIR="$PWD/runtime-tmp" node verify-live.mjs` matched both served HTML routes and all 31 static assets byte for byte.
- The same live smoke check rendered all three home tables and verified their solo menus, the public room browser and the debug menu in desktop and narrow Chromium without page errors.
- `git diff --check` passed. No owner decision is needed. New steering sets the next priority.

## 2026-12-22 · Turn 77

- Started clean on `main` at `a5f7d64`, matching `git ls-remote origin refs/heads/main`. The task queue is complete. Live `/`, `/debug` and `/healthz` returned HTTP 200.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- In a clean `git archive HEAD` copy, `bun install --frozen-lockfile` and `TMPDIR="$PWD/runtime-tmp" bun run e2e --workers=1 --reporter=dot` passed. The latter rebuilt every package and passed all 67 Playwright tests in 7.5 minutes. Vite emitted its existing bundle-size warning.
- `TMPDIR="$PWD/runtime-tmp" TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/blackjack-multiplayer.spec.ts tests/e2e/debug.spec.ts --workers=1 --reporter=dot -g 'both seats see cards leave|when the active host leaves|8-ball pool debug presets and a copied invite|air hockey debug presets, shared invites'` passed all four cases.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`. `diff -qr` matched all three live package builds to the isolated builds.
- The scratch `TMPDIR="$PWD/runtime-tmp" node verify-live.mjs` matched both served HTML routes and all 31 assets byte for byte. After correcting its game-picker selector, the same command passed the desktop and narrow Chromium checks for all three home tables, solo menus, the public room browser and the debug menu without page errors.
- `git diff --check` passed. No app changes or owner decisions were needed. New steering sets the next priority.

## 2026-12-22 · Turn 78

- Started clean on `main` at `9b585ec`, matching `git ls-remote origin refs/heads/main`. The task queue is complete. Live `/`, `/debug` and `/healthz` returned HTTP 200.
- `bun run check` and `bun run test --reporter=dot` passed, including all 295 unit tests.
- The first `git archive HEAD | tar -x` in `/tmp` hit a disk quota. Retrying the archive in `/var/tmp` worked. `TMPDIR="$PWD/runtime-tmp" bun install --frozen-lockfile` and `TMPDIR="$PWD/runtime-tmp" bun run e2e --workers=1 --reporter=dot` passed there. The latter rebuilt every package with the existing Vite bundle-size warning and passed all 67 Playwright tests in 7.9 minutes.
- `TMPDIR="$PWD/runtime-tmp" TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/air-hockey.spec.ts tests/e2e/blackjack-controls.spec.ts tests/e2e/pool.spec.ts --workers=1 --reporter=dot -g 'locked mouse can move and push|two blackjack players click or tap|three invited players rotate turns|two browsers see the same CPU turn'` passed all four cases.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after one startup retry. `systemctl --user is-active` returned `active`. `diff -qr` matched all three live package builds to the isolated builds.
- After correcting the solo button labels in the scratch script, `TMPDIR="$PWD/runtime-tmp" node verify-live.mjs` matched both HTML routes and all 31 served assets byte for byte. Desktop and narrow Chromium checked all three home tables, solo menus, the public room browser and the debug menu without page errors.
- `git diff --check` passed. This turn recorded verification. New owner steering sets the next priority.

## 2026-12-22 · Turn 79

- Started clean on `main` at `52aa460` with healthy live home, debug and readiness routes. During baseline verification, `git fetch origin main` found new owner steering. `git merge --ff-only origin/main` advanced to `94113d2`. The baseline browser suite passed all 67 cases.
- Added V to switch between first-person aim and the overhead planning view during a player's own pool turn. The shortcut and button share the camera transition. Added the HUD label and help, documented the shortcut, and queued the two sound tasks.
- `bun run check` and `bun run test --reporter=dot` passed for the change, including all 295 unit tests.
- In the isolated checkout prepared with `git archive HEAD | tar -x` and `bun install --frozen-lockfile`, `bun run e2e --workers=1 --reporter=dot` rebuilt every package and passed all 68 tests in 7.8 minutes. Vite emitted its existing bundle-size warning.
- In the isolated checkout, `UPDATE_SCREENSHOTS=1 bun run e2e tests/e2e/pool.spec.ts tests/e2e/debug.spec.ts --workers=1 --reporter=dot -g 'V switches the pool|two players aim and shoot|cue and spin drags|defaults to Immersive|8-ball pool debug presets|single-player pool starts'` passed all six cases. `UPDATE_SCREENSHOTS=1 node ./node_modules/@playwright/test/cli.js test tests/e2e/debug.spec.ts --workers=1 --reporter=dot -g '9-ball pool debug'` passed. Refreshed ten screenshots that show the shortcut.
- `TABLETOP_FAST_MOTION=0 node ./node_modules/@playwright/test/cli.js test tests/e2e/pool.spec.ts tests/e2e/air-hockey.spec.ts --workers=1 --reporter=dot -g 'V switches the pool|defaults to Immersive|locked mouse can move and push'` passed all three cases.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS --retry 12 --retry-delay 1 --retry-connrefused` verified live `/healthz` after a startup retry, and `systemctl --user is-active` returned `active`. `diff -qr` matched all three live package builds to the isolated build. The scratch `node verify-live-assets.mjs` matched both HTML routes and all 31 served assets byte for byte.
- The first `git push origin main` was rejected because remote `main` advanced. Fetched and merged owner commit `3a1647a`, which changes steering only. Queued the pool aim-guide setting and air hockey CPU difficulty after sound.
- `git diff --check` passed. The next task is adding recorded sound to pool shot replays. No owner decision is pending.
