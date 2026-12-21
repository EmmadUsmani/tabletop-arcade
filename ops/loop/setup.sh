#!/usr/bin/env bash
# Owner file. Run inside the build VM after cloning the repo:
#   GIT_NAME='...' GIT_EMAIL='...' bash ~/tabletop-arcade/ops/loop/setup.sh
# Idempotent. Installs tools and the user services; never starts the loop.
set -euo pipefail
REPO=$HOME/tabletop-arcade
: "${GIT_NAME:?set GIT_NAME}" "${GIT_EMAIL:?set GIT_EMAIL}"

command -v node >/dev/null || { echo 'ERROR: node is missing from the image' >&2; exit 1; }
command -v box-codex >/dev/null || { echo 'ERROR: box-codex is missing; create the VM with --codex' >&2; exit 1; }
# The homebox GitHub proxy refuses releases/latest/download links, so install a
# tagged release.
if [[ ! -x $HOME/.bun/bin/bun ]]; then
    bun_tag=$(gh api repos/oven-sh/bun/releases/latest --jq .tag_name)
    curl -fsSL https://bun.sh/install | bash -s "$bun_tag" >/dev/null
fi
export PATH=$HOME/.bun/bin:$PATH
command -v rg >/dev/null || sudo apt-get install -y -qq ripgrep >/dev/null

git -C "$REPO" config user.name "$GIT_NAME"
git -C "$REPO" config user.email "$GIT_EMAIL"

# Playwright's Chromium and its system libraries, for end-to-end tests.
(cd "$(mktemp -d)" && npx --yes playwright@latest install --with-deps chromium >/dev/null)

mkdir -p "$HOME/.config/systemd/user"
install -d -m 700 "$HOME/loop"
install -m 644 "$REPO/ops/loop/tabletop-loop.service" "$REPO/ops/loop/tabletop-arcade.service" "$HOME/.config/systemd/user/"
sudo loginctl enable-linger "$USER"
systemctl --user daemon-reload
systemctl --user enable tabletop-arcade.service tabletop-loop.service >/dev/null

echo "node $(node --version), bun $(bun --version), $(box-codex --version 2>/dev/null | tail -1)"
git -C "$REPO" ls-remote --exit-code origin main >/dev/null && echo 'git: origin reachable'
echo 'Setup done. Start the loop with: systemctl --user start tabletop-loop.service'
