#!/usr/bin/env bash

set -e

DICT_PATH=/usr/share/dict/words

function random_word() {
    cat "$DICT_PATH" | shuf -n 1
}

function random_id() {
    echo "$(random_word)-$(random_word)-$(random_word)"
}

BRANCH_NAME="worktree/$(random_id)"
WORKTREE_PATH="$HOME/workspace/.worktrees/$BRANCH_NAME"

git fetch origin

mkdir -p "$WORKTREE_PATH"

git worktree add -b "$BRANCH_NAME" "$WORKTREE_PATH"
cd "$WORKTREE_PATH"

git pull origin main

mise trust
mise setup

claude
