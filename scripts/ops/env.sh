#!/usr/bin/env bash
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd -- "$here/../.." && pwd)"
# shellcheck source=project.sh
. "$here/project.sh"

environment="${1:-}"
case "$environment" in
  production | preview | development) ;;
  *) echo "Usage: mise run ops:env production|preview|development" >&2; exit 2 ;;
esac

umask 077
existing="$OPS_ENV_DIR"
while [[ ! -d "$existing" ]]; do existing="$(dirname -- "$existing")"; done
existing="$(cd -- "$existing" && pwd -P)"
inside_checkout=false
case "$existing/" in
  "$(cd -- "$repo_root" && pwd -P)/"*) inside_checkout=true ;;
esac
if git -C "$existing" rev-parse --is-inside-work-tree > /dev/null 2>&1; then
  inside_checkout=true
fi
if [[ "$inside_checkout" == true ]]; then
  echo "Refusing to pull secrets into the checkout: $OPS_ENV_DIR. Set DRUDGERY_DOWNFALL_OPS_DIR outside it." >&2
  exit 1
fi
mkdir -p -- "$OPS_ENV_DIR"
dir="$(cd -- "$OPS_ENV_DIR" && pwd -P)"
chmod 700 "$dir"

if [[ ! -f "$repo_root/.vercel/project.json" ]]; then
  bash "$here/link.sh"
fi
target="$dir/$environment.env"
rm -f -- "$target"
cd -- "$repo_root"
vercel env pull "$target" --environment="$environment" --yes > /dev/null
chmod 600 "$target"
echo "Pulled $environment to $target. Variables:"
grep -oE '^[A-Za-z_][A-Za-z0-9_]*=' "$target" | tr -d '=' | tr '\n' ' '
echo
