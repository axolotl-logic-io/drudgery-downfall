#!/usr/bin/env bash
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=project.sh
. "$here/project.sh"
cd -- "$here/../.."
vercel link --yes --project "$VERCEL_PROJECT" --scope "$VERCEL_SCOPE"
