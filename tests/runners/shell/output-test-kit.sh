# shellcheck shell=bash
# Checks for the shell tests. A failed check is counted and the file goes on,
# so one run shows every failure. Each file keeps its scratch files in $work,
# and what the script under test printed in $work/out and $work/err.

failures=0
fail() {
  echo "FAIL: $*" >&2
  cat "${work:?}/out" "$work/err" >&2 2> /dev/null || true
  failures=$((failures + 1))
}
contains() { grep -Fq -- "$2" "$1" || fail "$1 must contain: $2"; }
not_contains() { if grep -Fq -- "$2" "$1"; then fail "$1 must not contain: $2"; fi; }

# Ends the file, whose tests are for the script or scripts named.
finish() {
  if [ "$failures" -gt 0 ]; then
    echo "$1: $failures check(s) failed" >&2
    exit 1
  fi
  echo "$1: all tests passed"
}
