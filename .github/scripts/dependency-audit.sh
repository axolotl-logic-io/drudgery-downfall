#!/usr/bin/env bash
set -euo pipefail

report="${RUNNER_TEMP:?}/dependency-audit.json"
advisories="$RUNNER_TEMP/repository-advisories.md"

# Lists the advisories that Next.js and Better Auth published on GitHub for a
# version in package-lock.json. npm's data can lack them for days.
repository_advisories() {
  local repository
  for repository in vercel/next.js better-auth/better-auth; do
    gh api --paginate "repos/$repository/security-advisories?per_page=100"
  done | jq -rs --slurpfile lock package-lock.json '
    def comparator: "(?<operator>[<>]=?|=|)\\s*v?(?<version>[0-9]+(?:\\.[0-9]+)*)[^\\s<>=]*";
    def numbers: split(".") | map(tonumber);
    # Compares as many numbers as the advisory gives, so 16.3.8 is at 16.3.
    def meets($operator; $version):
      .[:$version | length] as $installed |
      if $operator == ">=" then $installed >= $version
      elif $operator == ">" then $installed > $version
      elif $operator == "<=" then $installed <= $version
      elif $operator == "<" then $installed < $version
      else $installed == $version end;
    # Publishers write ranges by hand, some of which semver rejects or reads as
    # empty, such as ">= 15.0 < 15.5.16, >= 16.0 < 16.2.5". Each lower bound
    # starts a range of its own. A range that has other text covers everything.
    def covers($range):
      . as $installed |
      $range | gsub("=>"; ">=") | gsub("(?<low>[0-9.]+) - "; ">=\(.low) <=") |
      gsub(",| and "; " ") | gsub(">"; "|>") | split("|") |
      map(select(test("\\S"))) |
      length == 0 or any(.[];
        (gsub(comparator; "") | test("\\S")) or
        all(capture(comparator; "g"); . as $bound |
          $installed | meets($bound.operator; $bound.version | numbers)));
    # Some ranges have no upper bound. The fixed versions then end them. One
    # that is written "16.3.?" counts as the last 16.3 release.
    def fixed($range; $patched):
      . as $installed |
      [$patched | gsub("[?]"; "999") | scan("[0-9]+(?:\\.[0-9]+)+") | numbers] |
      ($range | contains("<") | not) and length > 0 and
        all(.[]; . as $version | $installed | meets(">="; $version));
    def installed($name):
      $lock[0].packages | to_entries[] |
      select(.key | endswith("node_modules/" + $name)) |
      .value.version | split("-")[0] | numbers;
    add | .[] | select(.withdrawn_at == null) |
    select(any(.vulnerabilities[]; . as $entry |
      any(installed($entry.package.name);
        ($entry.vulnerable_version_range // "") as $range |
        covers($range) and (fixed($range; $entry.patched_versions // "") | not)))) |
    "- [\(.ghsa_id)](\(.html_url)): \(.severity)"
  '
}

case "${1:-}" in
  scan)
    status=0
    mise run --quiet audit:dependencies -- --json > "$report" || status=$?
    # npm exits 1 both for findings and for registry errors. Only a valid
    # advisory report may open or update an issue.
    if ! total="$(jq -er 'select(.auditReportVersion == 2 and (.vulnerabilities | type == "object")) | .metadata.vulnerabilities.total | numbers' "$report")"; then
      echo "::error::npm audit did not return an advisory report (exit $status)." >&2
      exit 1
    fi
    if (( status > 1 )); then
      exit "$status"
    fi
    echo "npm audit reported $total vulnerable dependencies."
    repository_advisories > "$advisories"
    echo "Next.js and Better Auth published $(wc -l < "$advisories" | tr -d ' ') advisories for the installed versions."
    if (( total > 0 )) || [[ -s "$advisories" ]]; then
      echo "findings=true" >> "$GITHUB_OUTPUT"
    fi
    ;;
  report)
    title='Dependency audit found vulnerable dependencies'
    body="$(mktemp)"
    trap 'rm -f "$body"' EXIT
    {
      printf 'The dependency audit found vulnerable dependencies on %s at %s.\n\nnpm audit reported:\n\n' "$GITHUB_REF_NAME" "$GITHUB_SHA"
      jq -r '.metadata.vulnerabilities | to_entries[] | "- \(.key): \(.value)"' "$report"
      if [[ -s "$advisories" ]]; then
        printf '\nNext.js and Better Auth published these advisories for the installed versions:\n\n'
        cat "$advisories"
      fi
      printf '\nDownload the audit-dependencies artifact from the [workflow run](%s/%s/actions/runs/%s) for the npm advisories and affected packages.\n' "$GITHUB_SERVER_URL" "$GITHUB_REPOSITORY" "$GITHUB_RUN_ID"
    } > "$body"
    existing="$(gh issue list --state open --search "in:title \"$title\"" --json number,title |
      jq -r --arg title "$title" '[.[] | select(.title == $title)][0].number // empty')"
    if [[ -n "$existing" ]]; then
      gh issue edit "$existing" --body-file "$body"
    else
      gh issue create --title "$title" --body-file "$body"
    fi
    ;;
  *)
    echo "Usage: dependency-audit.sh <scan|report>" >&2
    exit 2
    ;;
esac
