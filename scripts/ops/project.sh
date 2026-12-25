# shellcheck shell=bash
# shellcheck disable=SC2034
VERCEL_SCOPE="modest-progress"
VERCEL_PROJECT="drudgery-downfall"
# Outside every checkout, so no build or test loads production settings.
OPS_ENV_DIR="${DRUDGERY_DOWNFALL_OPS_DIR:-$HOME/.config/drudgery-downfall}"
