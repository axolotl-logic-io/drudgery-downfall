#!/usr/bin/env bash
# Fails when a change rewrites a migration that main already has. Drizzle stores
# each applied file's hash, so the release would refuse to migrate. The
# applied-migration-repair label skips this.
set -euo pipefail

base="${1:?usage: applied-migrations.sh <base commit> <head commit>}"
head="${2:?usage: applied-migrations.sh <base commit> <head commit>}"
folder="drizzle"
journal="$folder/meta/_journal.json"

problems=0

while IFS=$'\t' read -r status path; do
  [ -n "$status" ] || continue
  if [ "$status" != A ]; then
    echo "::error file=$path::$path is a migration that main already has. Add a new migration instead of changing it."
    problems=$((problems + 1))
  fi
done < <(git diff --name-status --no-renames "$base" "$head" -- "$folder/*.sql")

if git cat-file -e "$base:$journal" 2>/dev/null; then
  base_journal="$(git show "$base:$journal")"
  head_journal="$(git show "$head:$journal" 2>/dev/null || echo '{"entries":[]}')"
  if ! jq -en --argjson b "$base_journal" --argjson h "$head_journal" \
    '$h.entries[0:($b.entries | length)] == $b.entries' > /dev/null; then
    echo "::error file=$journal::$journal changes or removes entries that main already has. Append new entries only."
    problems=$((problems + 1))
  fi
fi

if [ "$problems" -gt 0 ]; then
  echo "Production may already have applied these migrations, and a release refuses to migrate when they change." >&2
  echo "To restore a migration to what production applied, label the pull request applied-migration-repair." >&2
  exit 1
fi
echo "No applied migration changed."
