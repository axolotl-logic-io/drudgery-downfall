#!/usr/bin/env bash
set -uo pipefail

run() {
  local phase="$1" status
  shift
  "$@" && return 0
  status=$?
  printf 'Measured site: %s failed (exit %s).\nRERUN: npx measure-web-vitals\n' "$phase" "$status" >&2
  exit "$status"
}

# Descriptor 8 is the holder's input, and 7 its output.
progress="$(mktemp -d)" || exit 1
mkfifo "$progress/pipe" || exit 1
exec 8> >(exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./src/cli/base/site-imports.mts measure/web-vitals/site/hold-database.ts >"$progress/pipe")
exec 7<"$progress/pipe"
rm -r "$progress"
trap 'exec 8>&-; while read -r -u 7 _; do :; done' EXIT
run "taking the measuring database" read -r -u 7 _

started="$SECONDS"
run "building the site" env DRUDGERY_DOWNFALL_MEASURE_BUILD=1 next build
printf 'TIME: built the site in %ss\n' "$((SECONDS - started))" >&2
run "resetting the measuring database" read -r -u 7 _
trap - EXIT
NODE_ENV=production exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./src/cli/base/site-imports.mts measure/web-vitals/site/serve-site.ts
