#!/usr/bin/env bash
# Playwright's web server (playwright.config.ts): empties and migrates the
# Playwright test database while it builds the site, then serves the site
# (serve-playwright-site.ts) with the environment Playwright gives it, on the
# port it prints. Each setup failure names its rerun command before Playwright
# has test cases to report.
set -uo pipefail

run() {
  local phase="$1" status
  shift
  "$@" && return 0
  status=$?
  printf 'Playwright site: %s failed (exit %s).\nRERUN: mise run test:playwright\n' "$phase" "$status" >&2
  exit "$status"
}

# Every checkout shares the Playwright test database, so a process beside this
# one holds it (hold-playwright-database.ts) and resets it. This also keeps a
# second run away from this checkout's build output. The process lets go once its
# input, descriptor 8, closes, which happens when this script, and then the
# site, has stopped. That input is not a named pipe, because Node on macOS
# doesn't notice when one of those closes. Descriptor 7 reads the lines it
# prints.
progress="$(mktemp -d)" || exit 1
mkfifo "$progress/pipe" || exit 1
exec 8> >(exec node scripts/test-env/hold-playwright-database.ts >"$progress/pipe")
exec 7<"$progress/pipe"
rm -r "$progress"
# A failure before the site starts exits only once the holder has stopped,
# which ends its lines.
trap 'exec 8>&-; while read -r -u 7 _; do :; done' EXIT
run "taking the Playwright test database" read -r -u 7 _

# The build reads no database (src/server/shared/db/client.ts connects on first
# use), so the reset runs beside it.
started="$SECONDS"
# next.config.ts says what this build leaves out and which job checks it.
run "building the site" env DRUDGERY_DOWNFALL_PLAYWRIGHT_BUILD=1 next build
# On stderr, which Playwright's list reporter prints.
printf 'TIME: built the site in %ss\n' "$((SECONDS - started))" >&2
run "resetting the test database" read -r -u 7 _
trap - EXIT
NODE_ENV=production exec node scripts/test-env/serve-playwright-site.ts
