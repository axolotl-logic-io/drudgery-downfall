import { describe, expect, test } from "vitest";
import {
  checkLintSamples,
  type LintCase,
  type LintSample,
} from "#tests/runners/vitest/shared/lint-test-kit.ts";
import { PLAYWRIGHT_IMPORT, waitFor } from "./playwright-samples.ts";

const BROWSER_IMPORT = 'import { page } from "vitest/browser";';

const VITEST_EXAMPLES: readonly LintSample[] = [
  [BROWSER_IMPORT],
  ["control.getBoundingClientRect();", "boxOf"],
  ["control?.getBoundingClientRect();", "boxOfNow"],
  ["await vi.waitFor(() => ready());", "waitForCondition"],
  ["await new Promise(requestAnimationFrame);", "nextRenderingUpdate"],
  ["window.requestAnimationFrame(frame);", "nextRenderingUpdate"],
  ["panel.getAnimations({ subtree: true });", "settled"],
  ["await document.fonts.ready;", "settled"],
  ["await userEvent.tab();", "tabForward"],
  ["new ClipboardEvent(type, init);", "pasteText"],
  ["await boxOf(control);"],
  ["boxOfNow(control);"],
  ["await expect.element(control).toBeVisible();"],
  ["await waitForCondition(name, painted, limit);"],
  ["await settled();"],
  ["await nextRenderingUpdate();"],
  ["animationsOf(panel);"],
  ["await tabForward();"],
  ['pasteText(field, "Buy flour", "<b>Buy flour</b>");'],
];

function partExamples(runner: "browser" | "playwright"): readonly LintSample[] {
  const message = "stable browser or Playwright verbs";
  return [
    ['import { settle } from "#tests/shared/stable/in-page.ts";', message],
    ['import "#tests/shared/stable/in-page.ts";', message],
    ['const core = import("#tests/shared/stable/in-page.ts");', message],
    [`import { settled } from "#tests/shared/stable/${runner}.ts";`],
  ];
}

const BOX_METHOD = "boundingBox";

const ACTIONS: readonly LintSample[] = [
  [PLAYWRIGHT_IMPORT],
  ["control.boundingBox();", "boxOf"],
  ["page?.boundingBox();", "boxOf"],
  ["control.boundingBox?.();", "boxOf"],
  [`page["${BOX_METHOD}"]();`, "boxOf"],
  ["const measure = control.boundingBox;", "boxOf"],
  ["const { boundingBox: getBox } = control;", "boxOf"],
  ["const { boundingBox } = control;", "boxOf"],
  ["const { click: activate } = control;", "click"],
  ["control.isVisible();", "toBeVisible"],
  ["control.isHidden();", "toBeHidden"],
  [waitFor("waitForTimeout", "100"), "web-first assertion"],
  [waitFor("waitForLoadState"), "web-first assertion"],
  [waitFor("waitForSelector", '"h1"'), "web-first assertion"],
  [waitFor("waitForFunction", "() => true"), "waitForCondition"],
  ['page.emulateMedia({ reducedMotion: "reduce" });', "reduceMotion"],
  ["page.emulateMedia(options);", "reduceMotion"],
  ["page.emulateMedia({ ...options });", "reduceMotion"],
  ["const media = page.emulateMedia;", "reduceMotion"],
  ["const { emulateMedia } = page;", "reduceMotion"],
  ["page.reload();", "revisit"],
  ["const browserTab = page;"],
  ["browserTab.reload();", "revisit"],
  ["function refresh(tab: Page) { return tab.reload(); }", "revisit"],
  ["service.reload();"],
  ['page.keyboard.press("Tab");', "tabForward"],
  ['page.keyboard.press("Tab", { delay: 2 });', "tabForward"],
  ["const keyboard = page.keyboard;"],
  ['keyboard.press("Tab");', "tabForward"],
  ['keyboard?.press("Tab");', "tabForward"],
  ['keyboard.press("Escape");', "press"],
  ['control.press("Tab");', "press"],
  ["control.click();", "click"],
  ['page.keyboard.press("Escape");', "press"],
  ['page.emulateMedia({ colorScheme: "dark" });'],
  ['page.emulateMedia({ label: "reducedMotion" });'],
  ["page.emulateMedia({ colorScheme });"],
  ["await click(control);"],
  ["await expect(control).toBeVisible();"],
];

const FIRST = "first";
const CLOSEST = "closest";
const QUERY = "querySelector";

const LOCATOR_EXAMPLES: readonly LintSample[] = [
  ["rows.first();", "toHaveText"],
  ["rows.last();", "toHaveText"],
  ["rows.nth(1);", "toHaveText"],
  ["rows?.nth(1);", "toHaveText"],
  [`rows["${FIRST}"]();`, "toHaveText"],
  ["const { last } = rows;", "toHaveText"],
  ['page.locator("main");', "part kit"],
  [`root.${QUERY}("main");`, "part kit"],
  ['root.querySelectorAll("button");', "part kit"],
  ['root?.closest("main");', "part kit"],
  [`root["${CLOSEST}"]("main");`, "part kit"],
  ["const { querySelector } = root;", "part kit"],
  ['page.getByRole("button", { name: label });', "named"],
  ['page.getByRole("button", { disabled: true, name });', "named"],
  ['page.getByRole("heading", { level: 1 });'],
  ['page.getByRole(...named("button", label));'],
  ['page.getByRole(...named("button", containing(label)));'],
  ['await expect(rows).toHaveText(["one", "two"]);'],
  ["const [first, last] = rows;"],
  ['test("looks up a name", () => {});'],
];

const cases: readonly LintCase[] = [
  {
    name: "stable Playwright verbs redirect raw page and locator actions",
    rules: ["stable-playwright"],
    samples: {
      "tests/example/stable-reads.ts": ACTIONS,
      "tests/shared/ordinary.mts": [
        [PLAYWRIGHT_IMPORT],
        [waitFor("waitForSelector", '"h1"'), "web-first assertion"],
        ["const { waitForLoadState } = page;", "web-first assertion"],
        ["service.reload();"],
        ["const { keyboard: keys } = page;"],
        ['keys.press("Tab");', "tabForward"],
      ],
    },
  },
  {
    name: "stable browser verbs redirect raw reads, tab navigation and pastes",
    rules: ["stable-browser"],
    samples: {
      "tests/example/stable-reads.tsx": VITEST_EXAMPLES,
      "tests/example/dom.test.ts": [
        ['import { test } from "vitest";'],
        ["control.getBoundingClientRect();"],
      ],
    },
  },
  {
    name: "part kits import the stable verbs",
    rules: ["stable-parts"],
    samples: {
      "tests/runners/vitest/browser/shared/parts/sample/browser.ts":
        partExamples("browser"),
      "tests/runners/playwright/shared/parts/sample/playwright.ts":
        partExamples("playwright"),
    },
  },
  {
    name: "locator lint requires unique and accessible locators",
    rules: ["unique-test-locators", "role-test-locators"],
    samples: {
      "tests/example/date-lists.spec.ts": [
        [PLAYWRIGHT_IMPORT],
        ...LOCATOR_EXAMPLES,
      ],
      "tests/example/coming-up.tsx": [[BROWSER_IMPORT], ...LOCATOR_EXAMPLES],
      "tests/shared/parts/sample/selectors.ts": [
        [`root.${QUERY}("main");`],
        ['page.locator("main");'],
      ],
    },
  },
];

describe("stable interaction and locator lint rules", () => {
  test.for(cases)("$name", async (lintCase, { signal }) => {
    await expect(checkLintSamples(lintCase, signal)).resolves.toStrictEqual([]);
  });
});
