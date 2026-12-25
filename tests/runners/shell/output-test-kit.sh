# shellcheck shell=bash

failures=0
fail() {
  echo "FAIL: $*" >&2
  cat "${work:?}/out" "$work/err" >&2 2> /dev/null || true
  failures=$((failures + 1))
}
contains() { grep -Fq -- "$2" "$1" || fail "$1 must contain: $2"; }
not_contains() { if grep -Fq -- "$2" "$1"; then fail "$1 must not contain: $2"; fi; }

finish() {
  if [ "$failures" -gt 0 ]; then
    echo "$1: $failures check(s) failed" >&2
    exit 1
  fi
  echo "$1: all tests passed"
}
