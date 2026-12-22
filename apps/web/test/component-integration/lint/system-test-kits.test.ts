import { describe, expect, test } from "vitest";
import { checkLintFixture, type LintFixture } from "./lint-fixtures.ts";
import { PLAYWRIGHT_IMPORT } from "./playwright-examples.ts";

const fixtures: readonly LintFixture[] = [
  {
    name: "tests open extra browser contexts through the newDevice fixture",
    rules: ["system-test-devices"],
    samples: {
      "test/example/devices.spec.ts": [
        ["await browser.newContext();", "through newDevice"],
        ["await browser.newPage();", "through newDevice"],
        ["await newDevice();"],
      ],
      "test/example/devices.ts": [
        ["await browser.newContext();", "through newDevice"],
      ],
      "test/support/playwright/fixtures.ts": [["await browser.newContext();"]],
    },
  },
  {
    name: "Zotero list tests wait for the sync reply through the part kit",
    rules: ["zotero-sync"],
    samples: {
      "test/example/zotero-sync.spec.ts": [
        [PLAYWRIGHT_IMPORT],
        [
          'const sync = page.getByRole(...named("button", COPY.sync));',
          "syncZoteroList",
        ],
        [
          'await click(page.getByRole(...named("button", ZOTERO_COPY.list.sync)));',
          "syncZoteroList",
        ],
        [
          'await click(page.getByRole(...named("button", "Sync")));',
          "syncZoteroList",
        ],
        [
          'await expect(page.getByRole(...named("button", ZOTERO_COPY.list.sync))).toBeVisible();',
        ],
        ["await syncZoteroList(page);"],
      ],
    },
  },
];

describe("system test kits", () => {
  test.for(fixtures)("$name", async (fixture, { signal }) => {
    await expect(checkLintFixture(fixture, signal)).resolves.toStrictEqual([]);
  });
});
