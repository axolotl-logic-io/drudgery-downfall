import { describe, expect, test } from "vitest";
import {
  checkLintSamples,
  type LintCase,
} from "#tests/runners/vitest/shared/lint-test-kit.ts";

const PLAYWRIGHT_IMPORT = 'import type { Page } from "@playwright/test";';

const cases: readonly LintCase[] = [
  {
    name: "stable Playwright verbs redirect raw page and locator actions",
    rules: ["stable-playwright"],
    samples: {
      "tests/example/stable-reads.ts": [
        [PLAYWRIGHT_IMPORT],
        ["const box = await add.boundingBox();", "Vitest browser test"],
        ["control.isVisible();", "toBeVisible"],
        ["page.waitForLoadState();", "web-first assertion"],
        ["page.waitForFunction(() => true);", "web-first assertion"],
        ['page.emulateMedia({ reducedMotion: "reduce" });', "reduceMotion"],
        ["page.reload();", "revisit"],
        ['page.keyboard.press("Tab");', "press with the Tab key"],
        ["control.click();", "click, fill, check, select or press"],
        ['page.emulateMedia({ colorScheme: "dark" });'],
        ["await click(control);"],
      ],
    },
  },
  {
    name: "stable browser verbs redirect raw reads, tab navigation and pastes",
    rules: ["stable-browser"],
    samples: {
      "tests/example/stable-reads.tsx": [
        ['import { page } from "vitest/browser";'],
        ["control.getBoundingClientRect();", "boxOf"],
        ["await vi.waitFor(() => ready());", "waitForCondition"],
        [
          "await new Promise(requestAnimationFrame);",
          "settled or nextRenderingUpdate",
        ],
        ["await userEvent.tab();", "tabForward"],
        ["new ClipboardEvent(type, init);", "pasteText"],
        ["await boxOf(control);"],
      ],
    },
  },
  {
    name: "part kits import the stable verbs",
    rules: ["stable-parts"],
    samples: {
      "tests/runners/vitest/browser/shared/parts/sample/browser.ts": [
        [
          'import { settle } from "#tests/shared/stable/in-page.ts";',
          "stable browser or Playwright verbs",
        ],
        ['import { settled } from "#tests/shared/stable/browser.ts";'],
      ],
    },
  },
  {
    name: "locator lint requires accessible locators",
    rules: ["role-test-locators"],
    samples: {
      "tests/example/date-lists.spec.ts": [
        [PLAYWRIGHT_IMPORT],
        ['page.locator("main");', "part kit"],
        ['page.getByRole("button", { name: label });', "named"],
        ['page.getByRole(...named("button", label));'],
      ],
    },
  },
];

describe("stable interaction and locator lint rules", () => {
  test.for(cases)("$name", async (lintCase, { signal }) => {
    await expect(checkLintSamples(lintCase, signal)).resolves.toStrictEqual([]);
  });
});
