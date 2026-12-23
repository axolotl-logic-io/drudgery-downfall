import {
  devices,
  type PlaywrightTestOptions,
  type PlaywrightWorkerOptions,
  type Project,
} from "@playwright/test";
import { describe, expect, test, vi } from "vitest";
import config from "../../playwright.config.ts";
import { matching } from "../support/matchers.mts";

function project(
  name: string,
): Project<PlaywrightTestOptions, PlaywrightWorkerOptions> | undefined {
  return config.projects?.find((candidate) => candidate.name === name);
}

const TIMING_REPORT = /^playwright-runs\/[^/]+\/timings\.json$/u;

describe("the Playwright configuration", () => {
  test("the system tests' Chromium launches as it did", () => {
    expect(project("chromium")?.use).toStrictEqual(devices["Desktop Chrome"]);
  });

  test("every suite runs in Chromium only", () => {
    expect(config.projects?.map(({ name }) => name)).toStrictEqual([
      "chromium",
    ]);
  });

  test("each CI system run writes a per-test JSON report beside its diagnostics", async () => {
    vi.stubEnv("CI", "true");
    vi.resetModules();
    try {
      const { default: ci } = await import("../../playwright.config.ts");

      expect(ci.reporter).toContainEqual([
        "json",
        { outputFile: matching.stringMatching(TIMING_REPORT) },
      ]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  test.each([
    {
      suite: "system-integration",
      files: ["system-integration/**/*.spec.ts"],
      serverCount: 1,
    },
    { suite: "system", files: ["system/**/*.spec.ts"], serverCount: 2 },
    { suite: "acceptance", files: ["acceptance/**/*.spec.ts"], serverCount: 2 },
    {
      suite: "built-site",
      files: ["system/**/*.spec.ts", "acceptance/**/*.spec.ts"],
      serverCount: 2,
    },
    {
      suite: "playwright-helpers",
      files: ["component-integration/stable/*.spec.ts"],
      serverCount: 0,
    },
  ])(
    "$suite selects its own specs and starts the site when needed",
    async ({ suite, files, serverCount }) => {
      vi.stubEnv("DRUDGERY_DOWNFALL_PLAYWRIGHT_SUITE", suite);
      vi.resetModules();
      try {
        const { default: selected } = await import(
          "../../playwright.config.ts"
        );

        expect(selected.testMatch).toStrictEqual(files);
        expect(selected.webServer).toHaveLength(serverCount);
      } finally {
        vi.unstubAllEnvs();
      }
    },
  );
});
