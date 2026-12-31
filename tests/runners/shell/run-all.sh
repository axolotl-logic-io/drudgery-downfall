#!/usr/bin/env bash
# Runs every shell test, and stops at the first that fails.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

for test in *.test.sh; do
  bash "$test"
done
