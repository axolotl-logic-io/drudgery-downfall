#!/usr/bin/env bash
# Starts Claude Code in a new worktree of its own:
#
#   scripts/claude-worktree.sh
#
# Makes a branch, named with three random dictionary words, from the commit
# checked out here, merges the latest main into it, and sets up its worktree in
# ~/workspace/.worktrees/.
# Setup migrates the development database, which every checkout shares, and
# empties it if it has a migration that main lacks.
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

mise trust
mise setup

claude
