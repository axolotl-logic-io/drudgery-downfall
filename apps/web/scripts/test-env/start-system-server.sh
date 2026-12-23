#!/usr/bin/env bash
# Playwright's web server (playwright.config.ts): empties and migrates the
# system test database while it builds the site, then serves the site
# (serve-system.ts) with the environment Playwright gives it, on the port it
# prints. Each setup failure names its rerun command before Playwright has
# test cases to report.
set -uo pipefail
case "${DRUDGERY_DOWNFALL_PLAYWRIGHT_SUITE:-}" in
  acceptance|built-site|system|system-integration) task="test:$DRUDGERY_DOWNFALL_PLAYWRIGHT_SUITE" ;;
  *) task=test:system ;;
esac

run() {
  local phase="$1" status
  shift
  "$@" && return 0
  status=$?
  printf 'System test server: %s failed (exit %s).\nRERUN: mise run //apps/web:%s\n' "$phase" "$status" "$task" >&2
  exit "$status"
}

# One run at a time can use this checkout's build output. The worktree's Git
# directory stays in place across builds and test cleanup.
# Keep the descriptor open through reset, build and exec so the kernel releases
# the lock only after the processes using these resources have stopped.
git_dir="$(git rev-parse --absolute-git-dir)" || exit 1
exec 9>>"$git_dir/drudgery-downfall-system.lock" || exit 1
run "acquiring the checkout lock" perl -MFcntl=:flock -MErrno=EWOULDBLOCK - <<'PERL'
  open(my $lock, ">&=9") or die "Cannot open the system test lock: $!\n";
  if (!flock($lock, LOCK_EX | LOCK_NB)) {
    die "Cannot acquire the system test lock: $!\n" if $! != EWOULDBLOCK;
    print STDERR "A system test run is already running in this checkout. Retry after it stops.\n";
    exit 1;
  }
PERL

# Every checkout shares the system test database, so a process beside this one
# holds it (hold-system-database.ts) and resets it. It lets go once its input,
# descriptor 8, closes, which happens when this script, and then the site, has
# stopped. That input is not a named pipe, because Node on macOS doesn't notice
# when one of those closes. Descriptor 7 reads the lines it prints.
progress="$(mktemp -d)" || exit 1
mkfifo "$progress/pipe" || exit 1
exec 8> >(exec node scripts/test-env/hold-system-database.ts >"$progress/pipe")
exec 7<"$progress/pipe"
rm -r "$progress"
# A failure before the site starts exits only once the holder has stopped,
# which ends its lines.
trap 'exec 8>&-; while read -r -u 7 _; do :; done' EXIT
run "taking the system test database" read -r -u 7 _

# The build reads no database (src/server/shared/db/client.ts connects on first
# use), so the reset runs beside it.
started="$SECONDS"
# next.config.ts says what this build leaves out and which job checks it.
run "building the site" env DRUDGERY_DOWNFALL_SYSTEM_TEST_BUILD=1 next build
# On stderr, which Playwright's list reporter prints.
printf 'TIME: built the site in %ss\n' "$((SECONDS - started))" >&2
run "resetting the test database" read -r -u 7 _
trap - EXIT
NODE_ENV=production exec node scripts/test-env/serve-system.ts
