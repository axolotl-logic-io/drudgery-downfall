import { describe, expect, test } from "vitest";
import { checkLintFixture, type LintExample } from "./lint-fixtures.ts";
import { PLAYWRIGHT_IMPORT } from "./playwright-examples.ts";

const BROWSER_IMPORT = 'import { page } from "vitest/browser";';

const FIRST = "first";
const CLOSEST = "closest";
const QUERY = "querySelector";

const LOCATOR_EXAMPLES: readonly LintExample[] = [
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

describe("test locators", () => {
  test("locator lint requires unique and accessible locators", async ({
    signal,
  }) => {
    await expect(
      checkLintFixture(
        {
          rules: ["unique-test-locators", "role-test-locators"],
          samples: {
            "test/example/date-lists.spec.ts": [
              [PLAYWRIGHT_IMPORT],
              ...LOCATOR_EXAMPLES,
            ],
            "test/example/coming-up.tsx": [
              [BROWSER_IMPORT],
              ...LOCATOR_EXAMPLES,
            ],
            "test/support/parts/sample/selectors.ts": [
              [`root.${QUERY}("main");`],
              ['page.locator("main");'],
            ],
          },
        },
        signal,
      ),
    ).resolves.toStrictEqual([]);
  });
});
