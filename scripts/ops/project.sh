# shellcheck shell=bash
# The scripts that source this file use these variables.
# shellcheck disable=SC2034
# The Vercel team and project that host the site, sourced by the ops scripts.
# The release and preview workflows reach the same project through the repo
# variables VERCEL_ORG_ID and VERCEL_PROJECT_ID.
VERCEL_SCOPE="modest-progress"
# The project kept its old name when the site was renamed. `vercel link --yes`
# creates a project when none has this name, so it must match Vercel's.
VERCEL_PROJECT="project-buddy"
# Pulled environments live here, outside every checkout, so `next build` and
# the test commands never load production settings by accident.
OPS_ENV_DIR="${DRUDGERY_DOWNFALL_OPS_DIR:-$HOME/.config/drudgery-downfall}"
