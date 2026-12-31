#!/usr/bin/env bash
# Checks that we reviewed the license of every package that package.json names.
# React Doctor has its own license, so only the release that we read passes.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

reviewed='[license="MIT"], [license="ISC"], [license="Apache-2.0"], [license="MIT OR Apache-2.0"]'
react_doctor='[name="react-doctor"][version="0.9.23"][license="SEE LICENSE IN LICENSE"]'

if ! npm query --expect-result-count=0 \
  ":root > :not(.workspace, $reviewed, $react_doctor)" > /dev/null; then
  echo "A package has a license that we haven't reviewed. To see which, run: npm query ':root > *'" >&2
  exit 1
fi
