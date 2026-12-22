import { describe, expect, test } from "vitest";
import { checkLintFixture, type LintExample } from "./lint-fixtures.ts";
import { PLAYWRIGHT_IMPORT, waitFor } from "./playwright-examples.ts";

const BROWSER_SCOPE_MESSAGE =
  "Pass this value as the Playwright call's argument";
const BROWSER_SCOPE_EXAMPLES: readonly LintExample[] = [
  [PLAYWRIGHT_IMPORT],
  ['import { label as copy } from "./labels.ts";'],
  ['import type { Mode } from "./mode.ts";'],
  ['const title = "Home";'],
  ["page.evaluate(() => document.title === title);", BROWSER_SCOPE_MESSAGE],
  [
    "function readTitle() { return title; }\npage.evaluate(readTitle);",
    BROWSER_SCOPE_MESSAGE,
  ],
  [
    "const readLabel = () => copy;\nconst readLabelAlias = readLabel;\npage.evaluate(readLabelAlias);",
    BROWSER_SCOPE_MESSAGE,
  ],
  [
    'page.evaluate(() => { { const title = "Quests"; use(title); } return title; });',
    BROWSER_SCOPE_MESSAGE,
  ],
  [
    "function readDocumentTitle() { return document.title; }\npage.evaluate(readDocumentTitle);",
  ],
  [
    "link.evaluate((node) => node.textContent === copy);",
    BROWSER_SCOPE_MESSAGE,
  ],
  [
    "links.evaluateAll((nodes) => nodes.some((node) => node.textContent === title));",
    BROWSER_SCOPE_MESSAGE,
  ],
  [
    "page.evaluateHandle(function () { return { title }; });",
    BROWSER_SCOPE_MESSAGE,
  ],
  [
    "context.addInitScript(() => { document.title = title; });",
    BROWSER_SCOPE_MESSAGE,
  ],
  [
    'page[ "addInitScript" ](() => { document.title = title; });',
    BROWSER_SCOPE_MESSAGE,
  ],
  [
    "function read({ heading }: Labels) { return page.evaluate(() => heading); }",
    BROWSER_SCOPE_MESSAGE,
  ],
  [
    '{ const path = "/grimoires"; page.evaluate(() => location.pathname === path); }',
    BROWSER_SCOPE_MESSAGE,
  ],
  ["page.evaluate((title) => document.title === title, title);"],
  [
    "link.evaluate((node, { title }) => node.textContent === title, { title });",
  ],
  ['page.evaluate(() => { const title = "Quests"; return { title }; });'],
  ["{ const document = fakeDocument; use(document); }"],
  ["page.evaluate(() => document.title);"],
  ["page.evaluate(() => globalThis.location.href);"],
  ['page.evaluate(() => { const mode: Mode = "dark"; return mode; });'],
];

describe("playwright browser references", () => {
  test("playwright browser callbacks receive values as arguments", async ({
    signal,
  }) => {
    await expect(
      checkLintFixture(
        {
          rules: ["playwright-browser-references", "stable-playwright"],
          samples: {
            "test/example/browser-scope.spec.ts": BROWSER_SCOPE_EXAMPLES,
            "test/example/ordinary.ts": [
              ['const value = "Home";'],
              ["parser.evaluate(() => value);"],
            ],
            "test/support/stable/playwright.ts": [
              [PLAYWRIGHT_IMPORT],
              ['const goal = "Home";'],
              [
                waitFor("waitForFunction", "() => document.title === goal"),
                BROWSER_SCOPE_MESSAGE,
              ],
              [
                waitFor(
                  "waitForFunction",
                  "(title) => document.title === title, goal",
                ),
              ],
              [waitFor("waitForSelector", '"h1"')],
              ["control.boundingBox();"],
            ],
          },
        },
        signal,
      ),
    ).resolves.toStrictEqual([]);
  });
});
