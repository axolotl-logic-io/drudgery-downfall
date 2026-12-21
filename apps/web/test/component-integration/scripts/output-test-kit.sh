#!/usr/bin/env bash

die() { echo "FAIL: $*" >&2; exit 1; }
contains() { grep -Fq -- "$2" "$1" || die "$1 must contain: $2"; }
not_contains() { if grep -Fq -- "$2" "$1"; then die "$1 must not contain: $2"; fi; }

