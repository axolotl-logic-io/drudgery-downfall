#!/usr/bin/env bash
# Checks the shell scripts with ShellCheck, which npm doesn't have.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

git ls-files --cached --others --exclude-standard --deduplicate -z -- \
  '*.sh' '.github/scripts/*' measure/code-report |
  xargs -0 docker run --rm --network none --volume "$PWD:/repo:ro" --workdir /repo \
    koalaman/shellcheck:v0.11.0@sha256:61862eba1fcf09a484ebcc6feea46f1782532571a34ed51fedf90dd25f925a8d \
    --external-sources --source-path=SCRIPTDIR --
