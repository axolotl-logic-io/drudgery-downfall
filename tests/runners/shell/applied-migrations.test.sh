#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=output-test-kit.sh
source "$here/output-test-kit.sh"
scripts="$(cd "$here/../../../.github/scripts" && pwd)"
script="$scripts/applied-migrations.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

fresh() {
  rm -rf "$work/repo"
  mkdir -p "$work/repo/drizzle/0000_a" "$work/repo/drizzle/0001_b"
  cd "$work/repo"
  git init -q
  git config user.email test@example.test
  git config user.name Test
  echo "CREATE TABLE a (id int);" > drizzle/0000_a/migration.sql
  echo "CREATE TABLE b (id int);" > drizzle/0001_b/migration.sql
  git add -A
  git commit -qm base
}

expect() {
  local want="$1" name="$2" code=0
  git add -A
  git commit -qm "$name" --allow-empty
  bash "$script" HEAD^ HEAD > "$work/out" 2>&1 || code=$?
  if [ "$code" -ne "$want" ]; then
    fail "$name: exit $code, expected $want"
  fi
  cd "$scripts"
}

fresh
mkdir drizzle/0002_c
echo "CREATE TABLE c (id int);" > drizzle/0002_c/migration.sql
expect 0 "adding a migration passes"

fresh
echo "-- unrelated" > README.md
expect 0 "a change without migrations passes"

fresh
echo "-- a comment" >> drizzle/0001_b/migration.sql
expect 1 "editing an applied migration fails"

fresh
rm drizzle/0001_b/migration.sql
expect 1 "deleting an applied migration fails"

fresh
git mv drizzle/0001_b drizzle/0002_b
expect 1 "renaming an applied migration fails"

finish applied-migrations.sh
