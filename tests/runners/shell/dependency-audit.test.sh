#!/usr/bin/env bash
# Tests for dependency-audit.sh, against a fake `mise` that prints npm's
# report and a fake `gh` that answers with advisories. No network.
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=output-test-kit.sh
source "$here/output-test-kit.sh"
script="$(cd -- "$here/../../../.github/scripts" && pwd)/dependency-audit.sh"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT

mkdir "$work/bin" "$work/temp"
cat > "$work/bin/mise" <<'SH'
#!/usr/bin/env bash
printf '{"auditReportVersion":2,"vulnerabilities":{},"metadata":{"vulnerabilities":{"high":%s,"total":%s}}}\n' "$NPM_TOTAL" "$NPM_TOTAL"
(( NPM_TOTAL == 0 ))
SH
# Answers for Next.js with $NEXT, and for Better Auth with no advisories.
cat > "$work/bin/gh" <<'SH'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$GH_CALLS"
case "$*" in
  *"$FAILS"*) echo '{"message":"Not Found"}'; exit 1 ;;
  *repos/vercel/next.js/security-advisories*) printf '%s\n' "$NEXT" ;;
  *repos/better-auth/better-auth/security-advisories*) echo '[]' ;;
  *"issue list"*) echo "$ISSUES" ;;
  *"issue create"* | *"issue edit"*) cat "${!#}" > "$ISSUE_BODY" ;;
esac
SH
chmod +x "$work/bin/mise" "$work/bin/gh"
export PATH="$work/bin:$PATH" RUNNER_TEMP="$work/temp" GITHUB_OUTPUT="$work/output"
export GH_CALLS="$work/calls" ISSUE_BODY="$work/body" ISSUES='[]' NPM_TOTAL=0 FAILS=none
export GITHUB_REF_NAME=main GITHUB_SHA=abc GITHUB_SERVER_URL=https://github.com
export GITHUB_REPOSITORY=owner/repo GITHUB_RUN_ID=1
cd "$work"
echo '{"packages":{"node_modules/next":{"version":"16.5.0"},"node_modules/nextra":{"version":"1.0.0"}}}' > package-lock.json

# Sets NEXT to one advisory for PACKAGE, RANGE and the versions that fix it.
advise() {
  NEXT="$(jq -n --arg name "$1" --arg range "$2" --arg patched "$3" '[{
    ghsa_id: "GHSA-test", html_url: "https://github.com/advisory", severity: "high",
    summary: "Outside text", withdrawn_at: null,
    vulnerabilities: [{package: {name: $name}, vulnerable_version_range: $range, patched_versions: $patched}]
  }]')"
  export NEXT
}
scan() {
  : > "$GITHUB_OUTPUT"
  bash "$script" scan > "$work/out" 2>&1
}
found() {
  advise "$@"
  scan || die "The scan must pass for: $2"
  grep -Fqx findings=true "$GITHUB_OUTPUT" || die "The scan must report: $2 (fixed in: $3)"
}
not_found() {
  advise "$@"
  scan || die "The scan must pass for: $2"
  [[ ! -s "$GITHUB_OUTPUT" ]] || die "The scan must not report: $2 (fixed in: $3)"
}

# These are the forms that the two repositories write.
found next '>= 16.0.0, <= 16.5.1' 16.5.2
found next '>= 16.0 < 16.5.2' 16.5.2
found next '>= 15.0 < 15.5.16, >= 16.0 < 16.5.2' '15.5.16, 16.5.2'
found next '>= 16.0.0' '16.5.?'
found next '>=15, >=16' '15.5.8, 16.5.1'
found next '16.5.0' ''
found next '16.x' ''
found next '15.0.0 - 16.5.1' 16.5.2
found next 'every release' ''
not_found next '>= 16.0.0, <= 16.4.4' 16.4.5
not_found next '< 16.5.0' 16.5.0
not_found next '>= 15.5.0, <= 15.5.29' 15.5.31
not_found next '>= 16.6.0-beta.0, < 16.6.0-beta.5' 16.6.0-beta.5
not_found next '>= 16.0.0' '16.3.?'
not_found next '>=15, >=16' '15.5.8, 16.0.9'
not_found @next/other '>= 16.0.0, <= 16.5.1' 16.5.2

# npm's findings alone also open an issue.
NPM_TOTAL=1 scan || die "npm's findings must not fail the scan"
contains "$GITHUB_OUTPUT" findings=true

# A failed request fails the scan, for either repository.
for repository in vercel/next.js better-auth/better-auth; do
  if FAILS="repos/$repository" scan; then
    die "A failed request for $repository must fail the scan"
  fi
  not_contains "$GITHUB_OUTPUT" findings=true
done

# The issue gives an advisory's ID, severity and link, and none of its text.
found next '>= 16.0.0, <= 16.5.1' 16.5.2
bash "$script" report
contains "$GH_CALLS" "issue create --title Dependency audit found vulnerable dependencies"
contains "$ISSUE_BODY" "- [GHSA-test](https://github.com/advisory): high"
not_contains "$ISSUE_BODY" "Outside text"

# An open issue is updated.
ISSUES='[{"number":7,"title":"Dependency audit found vulnerable dependencies"}]' bash "$script" report
contains "$GH_CALLS" "issue edit 7"

echo "dependency-audit.sh: all tests passed"
