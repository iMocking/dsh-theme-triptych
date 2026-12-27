#!/usr/bin/env bash
# Install dsh-theme-triptych into a DSH profile with the official plugin CLI.
#
# Usage:
#   bash install/install.sh                      # profile: $DSH_PROFILE or "web"
#   bash install/install.sh <profile>            # e.g. "web"
#   bash install/install.sh <profile> <source>   # npm name, local directory, git URL, tarball
#
# `dsh plugin add` installs the package, selects its bundle layer, and lets the
# profile reload through HMR. The plugin then appears under Plugins -> Installed
# plugins and can be toggled or removed from the UI.
#
# Upgrading from 0.1.x? Remove the hand-written
# `- insert: ... dsh-theme-triptych` block from cordis.patch.yml, run
# `dsh plugin --profile <profile> remove dsh-theme-triptych`, then install again.
set -euo pipefail

PROFILE="${1:-${DSH_PROFILE:-web}}"
SOURCE="${2:-dsh-theme-triptych}"

# `dsh plugin` forwards to pnpm in the profile directory, so hand it an absolute
# path when the source is a local package directory.
if [ -d "$SOURCE" ]; then
  SOURCE="$(cd "$SOURCE" && pwd)"
fi

if ! command -v dsh >/dev/null 2>&1; then
  echo "error: dsh CLI not found on PATH." >&2
  echo "Use the Web UI instead: Plugins (插件) -> Add plugin (添加插件) -> enter '$SOURCE'." >&2
  exit 1
fi

echo "==> dsh plugin --profile $PROFILE add $SOURCE"
exec dsh plugin --profile "$PROFILE" add "$SOURCE"
