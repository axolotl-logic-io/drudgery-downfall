#!/usr/bin/env bash
# Fails when a change rewrites a migration that main already has. Drizzle stores
# each applied file's hash, so the release would refuse to migrate. The
# applied-migration-repair label skips this, for a repair or for npx drudgery-db
# squash.
set -euo pipefail

base="${1:?usage: applied-migrations.sh <base commit> <head commit>}"
head="${2:?usage: applied-migrations.sh <base commit> <head commit>}"
folder="drizzle"

problems=0

while IFS=$'\t' read -r status path; do
  [ -n "$status" ] || continue
  if [ "$status" != A ]; then
    echo "::error file=$path::$path is a migration that main already has. Add a new migration instead of changing it."
    problems=$((problems + 1))
  fi
done < <(git diff --name-status --no-renames "$base" "$head" -- "$folder/*.sql")

if [ "$problems" -gt 0 ]; then
  echo "Production may already have applied these migrations, and a release refuses to migrate when they change." >&2
  echo "If this restores a migration to what production applied, or squashes the migrations, label the pull request applied-migration-repair." >&2
  exit 1
fi
echo "No applied migration changed."
