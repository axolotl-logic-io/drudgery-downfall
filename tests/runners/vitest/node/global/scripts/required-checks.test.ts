// `mise run ops:required-checks` says what to change when branch protection
// on main doesn't require every workflow job
// (scripts/ops/required-checks.ts).
import { describe, expect, test } from "vitest";
import {
  type BranchProtection,
  requiredCheckProblems,
} from "#scripts/ops/required-checks.ts";

const GITHUB_ACTIONS = 15_368;

const LINT = `name: Lint
on:
  pull_request:
jobs:
  lint:
    name: lint
    runs-on: ubuntu-latest
`;

const VITEST_TESTS = `name: Vitest tests
on:
  pull_request:
jobs:
  test-vitest-node:
    runs-on: ubuntu-latest
`;

const PREVIEW = `name: Pull request preview
on:
  pull_request:
jobs:
  preview:
    name: preview
    steps:
      - run: echo
`;

const AUDIT = `name: Dependency audit
on:
  schedule:
    - cron: '23 10 * * *'
jobs:
  audit-dependencies:
    name: audit-dependencies
    runs-on: ubuntu-latest
`;

const WORKFLOWS: readonly string[] = [LINT, VITEST_TESTS, PREVIEW, AUDIT];

function protection(
  names: readonly string[],
  isEnforcedForAdmins = true,
): BranchProtection {
  return {
    strict: false,
    enforceAdmins: isEnforcedForAdmins,
    checks: names.map((context) => ({ context, appId: GITHUB_ACTIONS })),
  };
}

function complete(): BranchProtection {
  return protection(["lint", "test-vitest-node", "preview"]);
}

describe("required checks", () => {
  test("branch protection that requires every job has no problems", () => {
    expect(requiredCheckProblems(WORKFLOWS, complete())).toStrictEqual([]);
  });

  test("a job that a branch doesn't require is named with the fix", () => {
    const rules = protection(["lint", "preview"]);
    const [problem, ...rest] = requiredCheckProblems(WORKFLOWS, rules);

    expect(rest).toStrictEqual([]);
    expect(problem).toContain("`main`");
    expect(problem).toContain("doesn't require `test-vitest-node`");
    expect(problem).toContain(
      "branches/main/protection/required_status_checks",
    );
    expect(problem).toContain('{"context":"test-vitest-node","app_id":15368}');
  });

  test("main must require the preview job too", () => {
    const rules = protection(["lint", "test-vitest-node"]);
    const [problem] = requiredCheckProblems(WORKFLOWS, rules);

    expect(problem).toContain("`main`");
    expect(problem).toContain("doesn't require `preview`");
  });

  test("a check from another app doesn't count as required", () => {
    const rules = {
      ...complete(),
      checks: [
        ...protection(["lint", "preview"]).checks,
        { context: "test-vitest-node", appId: 1 },
      ],
    };
    const [problem] = requiredCheckProblems(WORKFLOWS, rules);

    expect(problem).toContain(
      "doesn't require `test-vitest-node` from GitHub Actions",
    );
    expect(problem).toContain("`test-vitest-node` (app 1)");
  });

  test("a required check that no job reports is named", () => {
    const rules = protection([
      "lint",
      "test-vitest-node",
      "preview",
      "test-old",
    ]);
    const [problem] = requiredCheckProblems(WORKFLOWS, rules);

    expect(problem).toContain("requires `test-old` (app 15368)");
  });

  test("a required check can cover jobs with matrix-specific names", () => {
    const playwright = `name: Playwright tests
on:
  pull_request:
jobs:
  test-playwright:
    needs: [test-shards]
    runs-on: ubuntu-latest
  test-shards:
    name: shard \${{ matrix.shard }}
    runs-on: ubuntu-latest
`;

    expect(
      requiredCheckProblems(
        [...WORKFLOWS, playwright],
        protection(["lint", "test-vitest-node", "test-playwright", "preview"]),
      ),
    ).toStrictEqual([]);
  });

  test("branch protection should drop a check that doesn't run on pull requests", () => {
    const rules = protection([
      "lint",
      "test-vitest-node",
      "preview",
      "audit-dependencies",
    ]);
    const [problem] = requiredCheckProblems(WORKFLOWS, rules);

    expect(problem).toContain(
      "requires `audit-dependencies` (app 15368), which no pull request workflow job reports.",
    );
    expect(problem).not.toContain('"context":"audit-dependencies"');
  });

  test("admins who can bypass main are a problem", () => {
    const rules = { ...complete(), enforceAdmins: false };

    expect(requiredCheckProblems(WORKFLOWS, rules)).toStrictEqual([
      expect.stringContaining("branches/main/protection/enforce_admins"),
    ]);
  });
});
