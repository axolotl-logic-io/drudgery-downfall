#!/usr/bin/env bash
# `mise run ops:link`: links the checkout to the site's Vercel project, writing the
# ignored .vercel/project.json, so `vercel logs`, `vercel env` and the other
# ops scripts work without --scope. Needs a personal `vercel login`.
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=project.sh
. "$here/project.sh"
cd -- "$here/../.."
vercel link --yes --project "$VERCEL_PROJECT" --scope "$VERCEL_SCOPE"
