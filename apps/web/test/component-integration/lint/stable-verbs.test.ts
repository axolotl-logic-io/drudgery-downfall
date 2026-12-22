import { describe, expect, test } from "vitest";
import {
  checkLintFixture,
  type LintExample,
  type LintFixture,
} from "./lint-fixtures.ts";
import { PLAYWRIGHT_IMPORT, waitFor } from "./playwright-examples.ts";

const BROWSER_IMPORT = 'import { page } from "vitest/browser";';

const VITEST_EXAMPLES: readonly LintExample[] = [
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

function partExamples(
  runner: "browser" | "playwright",
): readonly LintExample[] {
  const message = "stable browser or Playwright verbs";
  return [
    ['import { settle } from "../../stable/in-page.ts";', message],
    ['import "../../stable/in-page.ts";', message],
    ['const core = import("../../stable/in-page.ts");', message],
    [`import { settled } from "../../stable/${runner}.ts";`],
  ];
}

const BOX_METHOD = "boundingBox";

const ACTIONS: readonly LintExample[] = [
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

const fixtures: readonly LintFixture[] = [
  {
    name: "stable Playwright verbs redirect raw page and locator actions",
    rules: ["stable-playwright"],
    samples: {
      "test/example/stable-reads.ts": ACTIONS,
      "test/support/ordinary.mts": [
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
      "test/example/stable-reads.tsx": VITEST_EXAMPLES,
      "test/example/dom.test.ts": [
        ['import { test } from "vitest";'],
        ["control.getBoundingClientRect();"],
      ],
    },
  },
  {
    name: "part kits import the stable verbs",
    rules: ["stable-parts"],
    samples: {
      "test/support/parts/sample/browser.ts": partExamples("browser"),
      "test/support/parts/sample/playwright.ts": partExamples("playwright"),
    },
  },
];

describe("stable interaction lint rules", () => {
  test.for(fixtures)("$name", async (fixture, { signal }) => {
    await expect(checkLintFixture(fixture, signal)).resolves.toStrictEqual([]);
  });
});
