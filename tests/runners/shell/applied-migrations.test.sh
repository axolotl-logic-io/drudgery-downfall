#!/usr/bin/env bash
# Tests for applied-migrations.sh, run by the root `mise run test:shell`:
#
#   bash tests/runners/shell/applied-migrations.test.sh
#
# Each test commits a change to a throwaway repository with two migrations and
# checks the script's answer for that commit against its parent.
set -euo pipefail

scripts="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.github/scripts" && pwd)"
script="$scripts/applied-migrations.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

failures=0
fail() {
  echo "FAIL: $1" >&2
  failures=$((failures + 1))
}

journal() {
  local entries=""
  local tag when
  for tag in "$@"; do
    when="${tag%%:*}"
    tag="${tag#*:}"
    entries="${entries:+$entries,}{\"idx\":0,\"when\":$when,\"tag\":\"$tag\"}"
  done
  printf '{"version":"7","entries":[%s]}\n' "$entries"
}

# Makes a fresh repository whose first commit has migrations 0000 and 0001.
fresh() {
  rm -rf "$work/repo"
  mkdir -p "$work/repo/apps/web/drizzle/meta"
  cd "$work/repo"
  git init -q
  git config user.email test@example.test
  git config user.name Test
  echo "CREATE TABLE a (id int);" > apps/web/drizzle/0000_a.sql
  echo "CREATE TABLE b (id int);" > apps/web/drizzle/0001_b.sql
  journal 1:0000_a 2:0001_b > apps/web/drizzle/meta/_journal.json
  git add -A
  git commit -qm base
}

# Commits the working tree, runs the script on HEAD^ and HEAD, and checks its
# exit status: 0 to pass, 1 to fail.
expect() {
  local want="$1" name="$2" code=0
  git add -A
  git commit -qm "$name" --allow-empty
  bash "$script" HEAD^ HEAD > "$work/out" 2>&1 || code=$?
  if [ "$code" -ne "$want" ]; then
    fail "$name: exit $code, expected $want"
    cat "$work/out" >&2
  fi
  cd "$scripts"
}

fresh
echo "CREATE TABLE c (id int);" > apps/web/drizzle/0002_c.sql
journal 1:0000_a 2:0001_b 3:0002_c > apps/web/drizzle/meta/_journal.json
expect 0 "adding a migration passes"

fresh
echo "-- unrelated" > apps/web/README.md
expect 0 "a change without migrations passes"

fresh
echo "-- a comment" >> apps/web/drizzle/0001_b.sql
expect 1 "editing an applied migration fails"

fresh
rm apps/web/drizzle/0001_b.sql
journal 1:0000_a > apps/web/drizzle/meta/_journal.json
expect 1 "deleting an applied migration fails"

fresh
git mv apps/web/drizzle/0001_b.sql apps/web/drizzle/0002_b.sql
journal 1:0000_a 2:0002_b > apps/web/drizzle/meta/_journal.json
expect 1 "renaming an applied migration fails"

fresh
journal 1:0000_a 5:0001_b > apps/web/drizzle/meta/_journal.json
expect 1 "changing an applied journal entry fails"

if [ "$failures" -gt 0 ]; then
  echo "$failures applied-migrations test(s) failed" >&2
  exit 1
fi
echo "applied-migrations tests passed"
