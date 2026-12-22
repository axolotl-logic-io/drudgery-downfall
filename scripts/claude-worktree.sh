#!/usr/bin/env bash

set -e

if [[ "$1" == "" ]]; then
	echo "Please pass the branch name with file name conventions"
	exit
fi

BRANCH_NAME="worktree/$(scripts/random-identifier.sh)"
WORKTREE_PATH=~/workspace/.worktrees/$BRANCH_NAME

git fetch origin

mkdir -p "$WORKTREE_PATH"

git worktree add -b "$BRANCH_NAME" "$WORKTREE_PATH"
cd "$WORKTREE_PATH"

git pull origin main

mise trust
mise setup

claude
