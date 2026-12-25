#!/usr/bin/env bash
# `vercel inspect` answered "User not found" with the workflows' token in Vercel
# CLI 64.0.1, so this uses the REST API.
set -euo pipefail

host="${1:?usage: vercel-deployment.sh <url or host> [<seconds to wait>]}"
host="${host#https://}"
host="${host%%/*}"
wait_seconds="${2:-0}"
: "${VERCEL_TOKEN:?VERCEL_TOKEN is not set}"
: "${VERCEL_ORG_ID:?VERCEL_ORG_ID is not set}"

answer="$(mktemp)"
trap 'rm -f "$answer"' EXIT

fetch() {
  curl --silent --show-error --connect-timeout 5 --max-time 15 \
    --retry 3 --retry-max-time 15 --output "$answer" --write-out '%{http_code}' \
    -H "Authorization: Bearer $VERCEL_TOKEN" \
    "https://api.vercel.com/v13/deployments/$host?teamId=$VERCEL_ORG_ID"
}

deadline=$((SECONDS + wait_seconds))
while :; do
  http_status="$(fetch)"
  case "$http_status" in
    2??)
      state="$(jq -r '.readyState // empty' "$answer")"
      case "$state" in
        READY | ERROR | CANCELED) break ;;
      esac
      if ((SECONDS >= deadline)); then
        break
      fi
      ;;
    404)
      if ((SECONDS >= deadline)); then
        echo "Vercel deployment $host was not found (HTTP 404)" >&2
        exit 1
      fi
      ;;
    *)
      echo "Vercel deployment lookup for $host failed (HTTP $http_status)" >&2
      cat "$answer" >&2
      exit 1
      ;;
  esac
  remaining=$((deadline - SECONDS))
  if ((remaining > 10)); then
    remaining=10
  fi
  if ((remaining > 0)); then
    sleep "$remaining"
  fi
done
cat "$answer"
