#!/usr/bin/env bash
# Start, stop or check the Tabletop Arcade build VM on the homebox host.
# Usage: control.sh status|start|stop|restart-loop. Prints no secrets.
set -u
action="${1:-status}"
host="${HOMEBOX_HOST:-$(tailscale status 2>/dev/null | awk '/ubuntu/{print $2; exit}')}"
[ -n "$host" ] || { echo "homebox host not found: set HOMEBOX_HOST or check Tailscale" >&2; exit 1; }
on_host() { ssh -o ConnectTimeout=15 "$host" "bash -lc '$1'"; }
in_vm() { ssh -o ConnectTimeout=15 "$host" 'bash -lc "box ssh games -- bash -l -s"'; }

report() {
  on_host 'box ls' | awk 'NR==1 || $1=="games"'
  in_vm <<'VM' 2>/dev/null || echo "VM not reachable (stopped or still booting)"
echo "services: $(systemctl --user is-active tabletop-loop.service tabletop-arcade.service | tr '\n' ' ')"
curl -s -o /dev/null -m 5 -w "healthz: %{http_code}\n" http://127.0.0.1:8000/healthz
grep -E '"(phase|turn|last_result)"' ~/loop/status/heartbeat.json | tr -d ' ,"' | tr '\n' ' '; echo
[ -e ~/loop/STOP ] && echo "STOP file present: the loop stops after this turn"
true
VM
  lan="$(ssh -o ConnectTimeout=15 "$host" 'hostname -I' | tr ' ' '\n' | grep -m1 -E '^(192\.168|10\.|172\.(1[6-9]|2[0-9]|3[01]))\.')"
  [ -n "$lan" ] && curl -s -o /dev/null -m 5 -w "game page from this machine: %{http_code} (http://$lan:10100/)\n" "http://$lan:10100/"
}

case "$action" in
  status)
    report ;;
  start)
    on_host 'box start games' | tail -2
    for _ in $(seq 1 60); do
      in_vm <<<'curl -sf -m 3 http://127.0.0.1:8000/healthz >/dev/null' 2>/dev/null && break
      sleep 5
    done
    report ;;
  stop)
    on_host 'box stop games' | tail -2
    on_host 'box ls' | awk 'NR==1 || $1=="games"' ;;
  restart-loop)
    in_vm <<'VM'
# Use the helper from GitHub: the checkout may not have pulled it yet.
git -C ~/tabletop-arcade fetch -q origin
git -C ~/tabletop-arcade show origin/main:ops/loop/restart-after-turn.sh > ~/loop/restart-after-turn.sh || exit 1
systemd-run --user --unit=loop-restart-after-turn --collect bash ~/loop/restart-after-turn.sh >/dev/null 2>&1
sleep 2
if systemctl --user is-active --quiet loop-restart-after-turn.service && [ -e ~/loop/STOP ]; then
  echo "Restart scheduled: the loop stops after the current turn, pulls main and starts again."
else
  echo "Restart job failed to start:"; journalctl --user -u loop-restart-after-turn.service -n 3 --no-pager | tail -3
fi
grep -E '"(phase|turn)"' ~/loop/status/heartbeat.json | tr -d ' ,"' | tr '\n' ' '; echo
VM
    ;;
  *)
    echo "usage: control.sh status|start|stop|restart-loop" >&2; exit 2 ;;
esac
