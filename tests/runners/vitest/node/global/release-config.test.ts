/// <reference types="vite/client" />
// Guard production push releases, preview isolation and staged release safety.
import { describe, expect, test } from "vitest";
import packageJson from "#package.json" with { type: "json" };
import {
  at,
  isMapping,
  parseWorkflow,
  stepOf,
  stepsOf,
  textAt,
  type YamlMapping,
} from "#tests/runners/vitest/shared/release-config-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import vercelJson from "#vercel.json" with { type: "json" };

const WORKFLOWS = import.meta.glob<string>(
  ["/.github/workflows/release.yml", "/.github/workflows/preview.yml"],
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);

function workflowNamed(name: string): YamlMapping {
  const text = WORKFLOWS[`/.github/workflows/${name}.yml`];
  requireTestCondition(text !== undefined, `There is no ${name}.yml workflow`);
  return parseWorkflow(text);
}

const release = workflowNamed("release");
const preview = workflowNamed("preview");

const PUSH_COMMIT = /^\$\{\{ github\.sha \}\}$/u;
// The keys under the workflow's `on:`.
function triggers(workflow: YamlMapping): readonly string[] {
  const on = at(workflow, "on");
  if (!isMapping(on)) {
    return [];
  }
  return Object.keys(on);
}

// A step's or job's `timeout-minutes`, or NaN when it has none.
function minutes(mapping: YamlMapping): number {
  const text = textAt(mapping, "timeout-minutes");
  if (text === "") {
    return Number.NaN;
  }
  return Number(text);
}

describe("release configuration", () => {
  test("blocks Git from deploying any branch to Vercel", () => {
    expect(vercelJson.git.deploymentEnabled).toBe(false);
  });

  test("only main pushes start production releases", () => {
    expect(triggers(release)).toStrictEqual(["push"]);
    expect(at(release, "on", "push", "branches")).toStrictEqual(["main"]);
    expect(textAt(release, "jobs", "release", "if")).toBe("");
    expect(textAt(release, "jobs", "release", "environment")).toBe(
      "production",
    );

    const checkouts = stepsOf(release, "release").filter((step) =>
      textAt(step, "uses").startsWith("actions/checkout@"),
    );

    expect(checkouts.length).toBeGreaterThan(0);

    for (const checkout of checkouts) {
      expect(textAt(checkout, "with", "ref")).toMatch(PUSH_COMMIT);
    }
  });

  test("releases finish serially and stage production changes safely", () => {
    expect(textAt(release, "concurrency", "group")).toBe("production-release");
    expect(textAt(release, "concurrency", "cancel-in-progress")).toBe("false");

    const stages = stepsOf(release, "release")
      .map((step) => textAt(step, "id"))
      .filter((id) => id !== "");

    expect(stages).toStrictEqual([
      "build",
      "check",
      "migrate",
      "promote",
      "smoke",
    ]);
    expect(textAt(stepOf(release, "release", "id", "migrate"), "if")).toBe("");
  });

  test("same-repository pull requests into main, except Dependabot's, deploy and smoke-test a preview", () => {
    expect(triggers(preview)).toStrictEqual(["pull_request"]);
    expect(at(preview, "on", "pull_request", "branches")).toStrictEqual([
      "main",
    ]);
    expect(textAt(preview, "jobs", "preview", "environment")).toBe("preview");

    const condition = textAt(preview, "jobs", "preview", "if");

    expect(condition).toContain(
      "github.event.pull_request.head.repo.full_name == github.repository",
    );
    expect(condition).toContain(
      "github.event.pull_request.user.login != 'dependabot[bot]'",
    );
    expect(condition).toContain("github.actor != 'dependabot[bot]'");
    expect(textAt(preview, "concurrency", "cancel-in-progress")).toBe("true");

    const stages = stepsOf(preview, "preview")
      .map((step) => textAt(step, "name"))
      .filter((name) => name !== "");

    expect(stages).toStrictEqual(["Build the preview", "Smoke test"]);
  });

  test("only the preview's smoke test leaves out the database", () => {
    expect(
      textAt(stepOf(preview, "preview", "name", "Smoke test"), "run"),
    ).toContain("--without-database");
    expect(textAt(stepOf(release, "release", "id", "smoke"), "run")).toBe(
      'mise run release:smoke -- "https://$PRODUCTION_HOST"',
    );
  });

  test("both deployment jobs read the repository, and only the release writes issues", () => {
    expect(at(release, "permissions")).toStrictEqual({});
    expect(at(preview, "permissions")).toStrictEqual({});
    expect(at(release, "jobs", "release", "permissions")).toStrictEqual({
      contents: "read",
      issues: "write",
    });
    expect(at(preview, "jobs", "preview", "permissions")).toStrictEqual({
      contents: "read",
    });
  });

  // Both jobs hold deployment secrets.
  test.for([
    { workflow: release, job: "release" },
    { workflow: preview, job: "preview" },
  ])("the $job job runs no package's install script", ({ workflow, job }) => {
    const installs = stepsOf(workflow, job)
      .map((step) => textAt(step, "run"))
      .filter((run) => run.startsWith("npm ci"));

    expect(installs).toStrictEqual([
      expect.stringContaining("--ignore-scripts"),
    ]);
  });

  // Without a token, GitHub limits how many tools mise can download.
  test.for([
    { workflow: release, job: "release" },
    { workflow: preview, job: "preview" },
  ])("mise gets the $job job's GitHub token", ({ workflow, job }) => {
    const mise = stepsOf(workflow, job).find((step) =>
      textAt(step, "uses").startsWith("jdx/mise-action@"),
    );

    expect(at(mise ?? {}, "env", "MISE_GITHUB_TOKEN")).toContain(
      "github.token",
    );
  });

  // With no npm scripts and no build command, Vercel builds with plain
  // `next build`, which runs no migrations.
  test("the Vercel build is plain next build", () => {
    expect(packageJson).not.toHaveProperty("scripts");
    expect(vercelJson).not.toHaveProperty("buildCommand");
  });
});

// The failure report must run however a release stops.
describe("release failure reports", () => {
  // A step past its own limit fails while the job still runs, so the
  // failure report runs too.
  test.for([
    { workflow: release, job: "release" },
    { workflow: preview, job: "preview" },
  ])("every $job step finishes before the job limit", ({ workflow, job }) => {
    const deployment = at(workflow, "jobs", job);
    requireTestCondition(
      isMapping(deployment),
      `The workflow has no ${job} job`,
    );
    const jobLimit = minutes(deployment);

    expect(jobLimit).toBeGreaterThan(0);

    let sum = 0;
    for (const step of stepsOf(workflow, job)) {
      const name =
        ["name", "uses", "run"]
          .map((key) => textAt(step, key))
          .find((text) => text !== "") ?? "";
      const stepLimit = minutes(step);

      expect(stepLimit, `step ${name} has no timeout-minutes`).toBeGreaterThan(
        0,
      );
      expect(stepLimit).toBeLessThan(jobLimit);

      sum += stepLimit;
    }
    expect(sum).toBeLessThan(jobLimit);
  });

  test("the failure report also runs when the release is cancelled", () => {
    const report = stepOf(release, "release", "name", "Report the failure");
    const condition = textAt(report, "if");

    expect(condition).toContain("failure()");
    expect(condition).toContain("cancelled()");
  });
});
