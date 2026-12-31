#!/usr/bin/env bash
# Checks the workflows with actionlint and zizmor, which npm doesn't have.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

in_image() {
  docker run --rm --network none --volume "$PWD:/repo:ro" --workdir /repo "$@"
}

in_image rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667
in_image ghcr.io/zizmorcore/zizmor:1.33.1@sha256:ecd3ffe6158de1322e05a044ed43749bee12b1dccb7e1a7859bc6ac4b2a1c516 \
  --offline .github/workflows .github/actions
