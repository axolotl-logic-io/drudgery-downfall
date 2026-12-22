import { describe, expect, test } from "vitest";
import { checkLintFixture } from "./lint-fixtures.ts";
import { PLAYWRIGHT_IMPORT, waitFor } from "./playwright-examples.ts";

const DEADLINE_MESSAGE =
  "Use the shared system test deadline for readiness waits.";

describe("playwright deadlines", () => {
  test("system and stable verbs tests use the shared deadlines", async ({
    signal,
  }) => {
    await expect(
      checkLintFixture(
        {
          rules: ["playwright-test-deadline", "system-test-deadline"],
          samples: {
            "test/example/deadlines.spec.ts": [
              ['import { expect, test } from "@playwright/test";'],
              ["await expect(status).toBeVisible();"],
              ["await expect(page).toHaveURL(HOME_PATH);"],
              ["expect(settings).toEqual({ timeout: 1000 });"],
              [
                "await expect(page).toHaveURL(HOME_PATH, { timeout: 5000 });",
                "shared system test deadline",
              ],
              [
                "await expect(status).toBeVisible({ timeout: 5000 });",
                "shared system test deadline",
              ],
              [
                "await expect(body).not.toHaveText(text, { timeout: 1000 });",
                "shared system test deadline",
              ],
              [
                "await expect.poll(read, { timeout }).toBe(true);",
                "shared system test deadline",
              ],
              [
                'const shorter = { timeout: 5000 };\nawait expect(page).toHaveURL("/home", shorter);',
                DEADLINE_MESSAGE,
              ],
              [
                "function check() { const options = { timeout: 5000 }; const alias = options; return expect(status).toBeVisible(alias); }",
                DEADLINE_MESSAGE,
              ],
              [
                'const shared = { timeout: 5000 };\nawait expect(page).toHaveURL("/home", { ...shared });',
                DEADLINE_MESSAGE,
              ],
              [
                'const screenshot = { animations: "disabled" };\nawait expect(page).toHaveScreenshot(screenshot);',
              ],
              [
                'import { test as scenario } from "../support/playwright/fixtures.ts";',
              ],
              ["scenario.setTimeout(5000);", DEADLINE_MESSAGE],
              ["test.setTimeout(90000);", DEADLINE_MESSAGE],
              ["test.slow();", DEADLINE_MESSAGE],
              ['test[ "slow" ](wide);', DEADLINE_MESSAGE],
              ['test[ "setTimeout" ](90000);', DEADLINE_MESSAGE],
              [
                waitFor("setDefaultTimeout", "limit"),
                "shared system test deadline",
              ],
            ],
            "test/support/stable/playwright.ts": [
              [PLAYWRIGHT_IMPORT],
              [
                'const options = { timeout: 5000 };\nawait expect(page).toHaveURL("/home", options);',
                DEADLINE_MESSAGE,
              ],
            ],
            "test/example/deadline.spec.ts": [
              [
                'import { test } from "../support/playwright/request-fixtures.ts";',
              ],
              ["test.slow();", DEADLINE_MESSAGE],
              ['test("uses the shared deadline", () => {});'],
            ],
            "test/example/deadline.test.ts": [
              ['import { expect, test } from "vitest";'],
              ["test.slow();"],
              ["await expect(status).toBeVisible({ timeout: 5000 });"],
            ],
          },
        },
        signal,
      ),
    ).resolves.toStrictEqual([]);
  });
});
