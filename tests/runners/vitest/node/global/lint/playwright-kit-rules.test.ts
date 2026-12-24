import { describe, expect, test } from "vitest";
import {
  checkLintSamples,
  type LintCase,
} from "#tests/runners/vitest/shared/lint-test-kit.ts";
import { PLAYWRIGHT_IMPORT } from "./playwright-samples.ts";

const cases: readonly LintCase[] = [
  {
    name: "tests open extra browser contexts through the newDevice fixture",
    rules: ["playwright-devices"],
    samples: {
      "tests/example/devices.spec.ts": [
        ["await browser.newContext();", "through newDevice"],
        ["await browser.newPage();", "through newDevice"],
        ["await newDevice();"],
      ],
      "tests/example/devices.ts": [
        ["await browser.newContext();", "through newDevice"],
      ],
      "tests/runners/playwright/shared/fixtures.ts": [
        ["await browser.newContext();"],
      ],
    },
  },
  {
    name: "Zotero list tests wait for the sync reply through the part kit",
    rules: ["zotero-sync"],
    samples: {
      "tests/example/zotero-sync.spec.ts": [
        [PLAYWRIGHT_IMPORT],
        [
          'const sync = page.getByRole(...named("button", COPY.sync));',
          "syncZoteroPassage",
        ],
        [
          'await click(page.getByRole(...named("button", ZOTERO_COPY.list.sync)));',
          "syncZoteroPassage",
        ],
        [
          'await click(page.getByRole(...named("button", "Sync")));',
          "syncZoteroPassage",
        ],
        [
          'await expect(page.getByRole(...named("button", ZOTERO_COPY.list.sync))).toBeVisible();',
        ],
        ["await syncZoteroPassage(page);"],
      ],
    },
  },
];

describe("lint rules for Playwright kits", () => {
  test.for(cases)("$name", async (lintCase, { signal }) => {
    await expect(checkLintSamples(lintCase, signal)).resolves.toStrictEqual([]);
  });
});
