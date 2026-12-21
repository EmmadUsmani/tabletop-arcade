---
name: vm-control
description: Start, stop or check the Tabletop Arcade build VM (`games`) on the owner's homebox host, or restart its build loop after the current turn. Use when the owner says they're turning the PC off or on, asks to start or stop the box, the VM or the agent factory, or after changing ops/loop/.
---

# Control the build VM

The build loop runs in the homebox VM `games` on the owner's Ubuntu host.
Starting and stopping are manual on purpose. `box stop` turns off the VM's boot
setting, so a stopped VM stays stopped until `box start`.

Run `control.sh` from the repo root on the laptop:

```bash
bash .claude/skills/vm-control/control.sh status    # VM, services, health, loop, game page
bash .claude/skills/vm-control/control.sh start     # box start games, then wait until healthy
bash .claude/skills/vm-control/control.sh stop      # box stop games (clean guest shutdown)
bash .claude/skills/vm-control/control.sh restart-loop  # restart the loop after the current turn
```

It finds the host with `HOMEBOX_HOST`, else the Tailscale peer whose name
contains `ubuntu`, and runs `box` there. Tailscale SSH may ask for a periodic
browser check; if the command prints a login URL, give it to the owner.

## Stopping for the night

1. `control.sh stop`. The running turn is cut short. Its edits stay in the
   checkout and the next turn finishes or discards them. Earlier turns are
   already on GitHub.
2. Tell the owner it's safe to power off the PC.

## Starting in the morning

1. The owner powers on the PC. No login is needed.
2. `control.sh start`. It waits for `/healthz` and reports the loop's turn
   and the game page URL.
3. Report: VM running, loop turn number, health, page loading from the laptop.

## After changing `ops/loop/`

The supervisor loads `run.mjs` only at start. `control.sh restart-loop` creates
`~/loop/STOP`, waits for the current turn to finish, pulls `main`, removes
`STOP` and starts the loop again. It runs `ops/loop/restart-after-turn.sh`
from `origin/main`, since the VM's checkout may not have pulled it yet. It
returns at once; the restart happens when the turn ends.

## Don't

- Don't use `box rm`, `box resize` or `box ports` without the owner's word.
- Don't turn on `box autostart` unless the owner asks to test it; the agreed
  routine is manual.
- Changes to the host's SSH, Tailscale or firewall settings need the owner's
  word.
