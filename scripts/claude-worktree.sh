#!/usr/bin/env bash
set -euo pipefail

DICT_PATH=/usr/share/dict/words

words="$(shuf -n 3 "$DICT_PATH" | paste -s -d - -)"
BRANCH_NAME="worktree/$words"
WORKTREE_PATH="$HOME/workspace/.worktrees/$BRANCH_NAME"

git fetch origin

mkdir -p "$WORKTREE_PATH"

git worktree add -b "$BRANCH_NAME" "$WORKTREE_PATH"
cd "$WORKTREE_PATH"

git pull origin main

npm install
docker compose up --detach --wait --no-recreate

claude
