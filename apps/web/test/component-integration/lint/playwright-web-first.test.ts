import { describe, expect, test } from "vitest";
import { checkLintFixture, type LintExample } from "./lint-fixtures.ts";

const WEB_FIRST_EXAMPLES: readonly LintExample[] = [
  ['import { test } from "../support/playwright/fixtures.ts";'],
  ["await page.textContent(selector);", "toHaveText"],
  ["await control.innerText();", "toHaveText"],
  ["await control.innerHTML();", "toHaveJSProperty"],
  ["await control.inputValue();", "toHaveValue"],
  ['await control.getAttribute("aria-label");', "toHaveAttribute"],
  ["const { count } = rows;", "toHaveCount"],
  ["const { count: readCount } = rows;", "toHaveCount"],
  ["await control.isChecked();", "toBeChecked"],
  ["await control.isEnabled();", "toBeEnabled"],
  ["await control.isDisabled();", "toBeDisabled"],
  ["await control.isEditable();", "toBeEditable"],
  ['await rows?.["count"]();', "toHaveCount"],
  ["await rows.allTextContents();", "toHaveText"],
  ["await rows.allInnerTexts();", "toHaveText"],
  ['await expect(control).toHaveText( "Home" );'],
  ["await expect(rows).toHaveCount( 2 );"],
  ['await control.evaluate((node) => node.getAttribute("aria-label"));'],
];

describe("playwright web-first assertions", () => {
  test("playwright reads use web-first assertions", async ({ signal }) => {
    await expect(
      checkLintFixture(
        {
          rules: ["playwright-web-first"],
          samples: {
            "test/example/web-first.spec.ts": WEB_FIRST_EXAMPLES,
            "test/example/ordinary.ts": [
              ['import { test } from "./fixtures.ts";'],
              ["store.count();"],
            ],
            "test/example/browser.ts": [
              ['import type { Locator } from "vitest/browser";'],
              [
                'function read(locator: Locator) { return locator.getAttribute("title"); }',
              ],
            ],
            "test/support/playwright/web-first.ts": [
              ['import type { Locator } from "@playwright/test";'],
              [
                "function read(rows: Locator) { return rows.count(); }",
                "toHaveCount",
              ],
              ["await expect(rows).toHaveCount( 3 );"],
            ],
            "test/support/parts/navigation/playwright.ts": [
              ['import type { Locator } from "./types.ts";'],
              [
                'function read(locator: Locator) { return locator.getAttribute("class"); }',
                "toHaveAttribute",
              ],
              ['await control.evaluate((node) => node.getAttribute("class"));'],
            ],
            "test/support/parts/navigation/types.ts": [
              ['export type { Locator } from "@playwright/test";'],
            ],
          },
        },
        signal,
      ),
    ).resolves.toStrictEqual([]);
  });
});
