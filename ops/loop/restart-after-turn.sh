#!/usr/bin/env bash
# Owner file. Restart the loop on the latest harness without cutting a turn short:
# stop after the current turn, pull main, start again. Run detached in the guest,
# for example: systemd-run --user --collect bash ~/tabletop-arcade/ops/loop/restart-after-turn.sh
set -u
touch ~/loop/STOP
while systemctl --user is-active --quiet tabletop-loop.service; do sleep 10; done
git -C ~/tabletop-arcade pull -q --ff-only || git -C ~/tabletop-arcade merge -q --no-edit origin/main
rm -f ~/loop/STOP
systemctl --user start tabletop-loop.service
echo "restarted $(date -u +%FT%TZ) at $(git -C ~/tabletop-arcade log --oneline -1)" >> ~/loop/logs/restart-after-turn.log
