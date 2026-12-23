import { describe, expect, test } from "vitest";
import {
  checkLintFixture,
  type LintExample,
  type LintFixture,
} from "./lint-fixtures.ts";
import { PLAYWRIGHT_IMPORT, waitFor } from "./playwright-fixtures.ts";

const BROWSER_SCOPE_MESSAGE =
  "Pass this value as the Playwright call's argument";
const DEADLINE_MESSAGE =
  "Use the shared system test deadline for readiness waits.";
const HELPER_MESSAGE =
  "must make an assertion or call another assertion helper";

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
    'page.evaluate(() => { { const title = "Grimoires"; use(title); } return title; });',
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
  ['page.evaluate(() => { const title = "Grimoires"; return { title }; });'],
  ["{ const document = fakeDocument; use(document); }"],
  ["page.evaluate(() => document.title);"],
  ["page.evaluate(() => globalThis.location.href);"],
  ['page.evaluate(() => { const mode: Mode = "dark"; return mode; });'],
];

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

const fixtures: readonly LintFixture[] = [
  {
    name: "playwright browser callbacks receive values as arguments",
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
  {
    name: "playwright reads use web-first assertions",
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
  {
    name: "requires Playwright assertion helpers to assert an outcome",
    rules: ["playwright-assertion-helpers"],
    samples: {
      "test/example/sign-in-pages.ts": [
        ['import { expect } from "@playwright/test";'],
        [
          "async function expectSignIn(page) { await page.goto('/'); }",
          HELPER_MESSAGE,
        ],
        ["function expectReference() { return expect; }", HELPER_MESSAGE],
        ["function expectSelf() { expectSelf(); }", HELPER_MESSAGE],
        [
          "function expectUnused() { function check() { expect(ready).toBe(true); } }",
          HELPER_MESSAGE,
        ],
        [
          "function expectStored() { const check = () => expect(ready).toBe(true); }",
          HELPER_MESSAGE,
        ],
        [
          "async function expectLoaded(page) { await expect(page).toHaveURL('/'); }",
        ],
        ["async function openPage(page) { await page.goto('/'); }"],
      ],
      "test/support/playwright/assertions.ts": [
        ['import { expect } from "@playwright/test";'],
        ["const expectMain = () => main;", HELPER_MESSAGE],
        [
          "const expectMissingValue = function () { return value; };",
          HELPER_MESSAGE,
        ],
        ["const expectPresent = () => expect(value).toBe(true);"],
        [
          "const expectReadiness = function () { return expect.poll(read).toBe(true); };",
        ],
        ["function expectSummary() { expect.soft(value).toBe(true); }"],
        ["async function expectOutcome() { await expectLoaded(page); }"],
        ["function expectFromKit() { kit.expectLoaded(page); }"],
      ],
      "test/support/parts/example/playwright.ts": [
        ['import { expect } from "@playwright/test";'],
        ["const kit = { expectMissing() { return main(); } };", HELPER_MESSAGE],
        ["class Kit { expectMissing() { return main(); } }", HELPER_MESSAGE],
        ["const props = { expectTitle: () => title };", HELPER_MESSAGE],
        [
          "const checkedKit = { expectReady() { return expect(ready).toBe(true); } };",
        ],
      ],
      "test/acceptance/example.spec.ts": [
        [
          "function expectBoth() { return Promise.all(pages.map(page => expect(page).toHaveTitle(title))); }",
        ],
      ],
      "test/example/ordinary.test.ts": [
        ['import { expect } from "vitest";'],
        ["function expectValue() { return 2; }"],
      ],
    },
  },
  {
    name: "system and stable verbs tests use the shared deadlines",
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
        [waitFor("setDefaultTimeout", "limit"), "shared system test deadline"],
      ],
      "test/support/stable/playwright.ts": [
        [PLAYWRIGHT_IMPORT],
        [
          'const options = { timeout: 5000 };\nawait expect(page).toHaveURL("/home", options);',
          DEADLINE_MESSAGE,
        ],
      ],
      "test/example/deadline.spec.ts": [
        ['import { test } from "../support/playwright/request-fixtures.ts";'],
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
];

describe("playwright lint rules", () => {
  test.for(fixtures)("$name", async (fixture, { signal }) => {
    await expect(checkLintFixture(fixture, signal)).resolves.toStrictEqual([]);
  });
});
