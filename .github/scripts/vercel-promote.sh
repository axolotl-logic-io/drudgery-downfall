#!/usr/bin/env bash
# `vercel promote` fails with "User not found" for the workflows' token, so this
# uses the REST API.
set -euo pipefail

id="${1:?usage: vercel-promote.sh <deployment id>}"
: "${VERCEL_TOKEN:?VERCEL_TOKEN is not set}"
: "${VERCEL_ORG_ID:?VERCEL_ORG_ID is not set}"
: "${VERCEL_PROJECT_ID:?VERCEL_PROJECT_ID is not set}"

answer="$(mktemp)"
trap 'rm -f "$answer"' EXIT

curl_status=0
http_status="$(curl --silent --show-error --retry 3 --retry-max-time 60 \
  --connect-timeout 5 --max-time 20 --request POST \
  --output "$answer" --write-out '%{http_code}' \
  -H "Authorization: Bearer $VERCEL_TOKEN" \
  "https://api.vercel.com/v10/projects/$VERCEL_PROJECT_ID/promote/$id?teamId=$VERCEL_ORG_ID")" ||
  curl_status=$?

if [ "$curl_status" -eq 0 ]; then
  case "$http_status" in
    2??)
      echo "Vercel accepted the promotion of $id (HTTP $http_status)"
      exit 0
      ;;
  esac
fi

{
  echo "Vercel did not promote $id: HTTP ${http_status:-none}, curl exit $curl_status"
  cat "$answer"
  echo
} >&2
exit 1
