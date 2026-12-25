import { describe, expect, test } from "vitest";
import {
  checkLintSamples,
  type LintCase,
} from "#tests/runners/vitest/shared/lint-test-kit.ts";

const PLAYWRIGHT_IMPORT = 'import { expect, test } from "@playwright/test";';
const DEADLINE_MESSAGE = "shared Playwright deadline";

const cases: readonly LintCase[] = [
  {
    name: "playwright browser callbacks receive values as arguments",
    rules: ["playwright-browser-references"],
    samples: {
      "tests/example/browser-scope.spec.ts": [
        [PLAYWRIGHT_IMPORT],
        ['const title = "Home";'],
        [
          "page.evaluate(() => document.title === title);",
          "Pass this value as the Playwright call's argument",
        ],
        ["page.evaluate((title) => document.title === title, title);"],
      ],
    },
  },
  {
    name: "playwright reads use web-first assertions",
    rules: ["playwright-web-first"],
    samples: {
      "tests/example/web-first.spec.ts": [
        [PLAYWRIGHT_IMPORT],
        ["await control.innerText();", "toHaveText"],
        ["await expect(control).toHaveText(label);"],
      ],
    },
  },
  {
    name: "requires Playwright assertion helpers to assert an outcome",
    rules: ["playwright-assertion-helpers"],
    samples: {
      "tests/example/sign-in-pages.ts": [
        [PLAYWRIGHT_IMPORT],
        [
          "async function expectSignIn(page) { await page.goto('/'); }",
          "must make an assertion or call another assertion helper",
        ],
        [
          "async function expectLoaded(page) { await expect(page).toHaveURL('/'); }",
        ],
      ],
    },
  },
  {
    name: "Playwright tests and stable verbs use the shared deadlines",
    rules: ["playwright-test-deadline", "playwright-wait-deadline"],
    samples: {
      "tests/example/deadlines.spec.ts": [
        [PLAYWRIGHT_IMPORT],
        ["test.slow();", DEADLINE_MESSAGE],
        [
          "await expect(status).toBeVisible({ timeout: 5000 });",
          DEADLINE_MESSAGE,
        ],
        ["await expect(status).toBeVisible();"],
      ],
    },
  },
  {
    name: "tests open extra browser contexts through the newDevice fixture",
    rules: ["playwright-devices"],
    samples: {
      "tests/example/devices.spec.ts": [
        ["await browser.newContext();", "through newDevice"],
        ["await newDevice();"],
      ],
    },
  },
];

describe("playwright lint rules", () => {
  test.for(cases)("$name", async (lintCase, { signal }) => {
    await expect(checkLintSamples(lintCase, signal)).resolves.toStrictEqual([]);
  });
});
