#!/usr/bin/env bash
# Compact status of Tabletop Arcade and its build loop on homebox.
# Read-only, apart from `git pull`. Usage: status.sh [hours]. Prints no secrets.
# Reaches the build VM with the laptop's `ssh games` alias, falling back to
# `box ssh games` on the homebox host (HOMEBOX_HOST, or the first Tailscale
# peer whose name contains "ubuntu").
set -u
hours="${1:-12}"
since="$(date -u -v-"${hours}"H +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d "${hours} hours ago" +%Y-%m-%dT%H:%M:%SZ)"
cd "$(git rev-parse --show-toplevel)" || exit 1

git pull --quiet --ff-only origin main 2>&1 | tail -2
echo "== Now: $(date -u '+%Y-%m-%d %H:%M UTC')"
echo "== Commits in the last ${hours}h: $(git log --since="$since" --format=%h | wc -l | tr -d ' ')"
TZ=UTC git log --since="$since" --date=format-local:'%m-%d %H:%M' --format='%h %ad %s' | cut -c1-100 | head -30
total="$(git log --since="$since" --format=%s | wc -l | tr -d ' ')"
guard="$(git log --since="$since" --format=%s | grep -c -E '^(Restore owner files|Record .*blocker|Verify|Re-?check|Recover) ')"
echo "== Guarding or re-checking commits: ${guard} of ${total}. A high share may mean busywork or a stuck loop"
echo "== Latest steering"
awk '/^### /{print; n++} n==2{exit}' STEERING.md
echo "== Latest progress"
awk '/^## /{h=NR} {line[NR]=$0} END{for (i=h; i<=NR; i++) print line[i]}' PROGRESS.md | head -16 | cut -c1-160
echo "== Tasks: $(grep -c '^- \[x\]' TASKS.md) done, $(grep -c '^- \[ \]' TASKS.md) open. Next open:"
grep -m 3 '^- \[ \]' TASKS.md | cut -c1-120
echo "== NEEDS_FROM_HUMAN.md changes in the last ${hours}h"
git log --since="$since" --format='%h %s' -- NEEDS_FROM_HUMAN.md | head -5
git diff "$(git log --since="$since" --format=%H -- NEEDS_FROM_HUMAN.md | tail -1)^" HEAD -- NEEDS_FROM_HUMAN.md 2>/dev/null | grep '^+[^+]' | cut -c1-160 | head -12

remote_vm='
echo "== VM"
echo "services: $(systemctl --user is-active tabletop-loop.service tabletop-arcade.service | tr "\n" " ")"
curl -s -o /dev/null -w "healthz: %{http_code}\n" -m 5 http://127.0.0.1:8000/healthz
df -h / | awk "NR==2 {print \"disk: \" \$5 \" used, \" \$4 \" free\"}"
echo "git: $(git -C ~/tabletop-arcade status -sb | head -1)"
echo "== Loop"
grep -E "\"(phase|turn|last_result|last_model|last_health|consecutive_failures)\"" ~/loop/status/heartbeat.json | tr -d " ,\"" | tr "\n" " "; echo
[ -e ~/loop/STOP ] && echo "STOP file present: the loop stops after this turn"
tail -4 ~/loop/logs/supervisor.log | cut -c1-160
echo "== Loop warnings since $since"
grep -E "WARNING|ERROR" ~/loop/logs/supervisor.log | awk -v s="$since" "\$1 >= s" | tail -4 | cut -c1-200
echo "== Turn token use"
node ~/tabletop-arcade/ops/loop/watch.mjs --stats --stats-turns 5
'
remote_host='
echo "== Host"
box ls 2>/dev/null | awk "NR==1 || \$1==\"games\""
log=~/.homebox/boxes/games/run/vmnet.log
grep "GitHub proxy started" "$log" | tail -1 | grep -o "\"mode\":\"[a-z]*\""
refused=$(grep "git-receive-pack\",\"status\":403" "$log" | awk -F"\"time\":\"" -v s="$since" "{split(\$2,a,\"\\\"\"); if (a[1] >= s) print}")
echo "refused pushes since $since: $(printf "%s" "$refused" | grep -c .)"
printf "%s\n" "$refused" | tail -2 | cut -c1-200
'

host="${HOMEBOX_HOST:-$(tailscale status 2>/dev/null | awk '/ubuntu/{print $2; exit}')}"
if ssh -o BatchMode=yes -o ConnectTimeout=8 games true 2>/dev/null; then
  ssh -o BatchMode=yes games bash -l -s <<<"since=$since; $remote_vm"
elif [ -n "$host" ]; then
  echo "(ssh games unavailable; using the homebox host)"
  ssh -o ConnectTimeout=15 "$host" 'bash -lc "box ssh games -- bash -l -s"' <<<"since=$since; $remote_vm"
else
  echo "== VM unreachable: no ssh games alias and no homebox host found"
fi
[ -n "$host" ] && ssh -o ConnectTimeout=15 "$host" bash -l -s <<<"since=$since; $remote_host"

if [ -n "$host" ]; then
  lan="$(ssh -o ConnectTimeout=15 "$host" 'hostname -I' | tr ' ' '\n' | grep -m1 -E '^(192\.168|10\.|172\.(1[6-9]|2[0-9]|3[01]))\.')"
  [ -n "$lan" ] && curl -s -o /dev/null -m 5 -w "== Game page from this machine: %{http_code} (http://$lan:10100/)\n" "http://$lan:10100/"
fi
