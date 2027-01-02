#!/usr/bin/env bash
# Builds the site for production and serves it. Everything that checks or
# measures the running site uses this.
#
# It serves the development database on port 3000, or on PORT. With --temporary,
# it serves an empty database on any free port, and drops the database at the end.
set -uo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." || exit 1

database=development
if [[ "${1:-}" == --temporary ]]; then
  database=temporary
  shift
fi
if (($# > 0)); then
  echo "Usage: npm run preview [-- --temporary]" >&2
  exit 1
fi

run() {
  local phase="$1" status
  shift
  "$@" && return 0
  status=$?
  printf 'Preview: %s failed (exit %s).\n' "$phase" "$status" >&2
  exit "$status"
}

is_taken() {
  (exec 3<> "/dev/tcp/localhost/$1") 2> /dev/null
}

if [[ "$database" == temporary ]]; then
  PORT="$(node -e 'const server = require("node:net").createServer().listen(0, "localhost", () => {
    process.stdout.write(String(server.address().port));
    server.close();
  });')" || exit 1
else
  PORT="${PORT:-3000}"
  if is_taken "$PORT"; then
    echo "Something already uses port $PORT. Stop it, or choose another port with PORT=3001 npm run preview." >&2
    exit 1
  fi
fi
export PORT APP_ORIGIN="http://localhost:$PORT" DRUDGERY_DOWNFALL_LOCAL_PREVIEW=1

# Next reads .env.development only in development. The environment wins over
# these files, and .env.local wins over .env.development.
next=(node --env-file=.env.development)
if [[ -f .env.local ]]; then
  next+=(--env-file=.env.local)
fi
next+=(node_modules/next/dist/bin/next)

# Descriptor 8 is the holder's input, and 7 its output. The server inherits 8, so
# the holder ends when the server does, however that happens.
progress="$(mktemp -d)" || exit 1
mkfifo "$progress/pipe" || exit 1
exec 8> >(exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./src/cli/base/site-imports.mts preview/hold-database.ts "$database" > "$progress/pipe")
exec 7< "$progress/pipe"
rm -r "$progress"
trap 'exec 8>&-; while read -r -u 7 _; do :; done' EXIT
run "taking the database" read -r -u 7 DATABASE_URL
export DATABASE_URL

started="$SECONDS"
run "building the site" "${next[@]}" build
printf 'TIME: built the site in %ss\n' "$((SECONDS - started))" >&2
run "preparing the database" read -r -u 7 _
trap - EXIT
exec "${next[@]}" start --hostname localhost
