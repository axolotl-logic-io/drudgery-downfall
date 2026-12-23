import { expect, type Page } from "@playwright/test";
import { THEMES } from "@/components/features/appearance/themes.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import { pageTitle } from "@/copy/shared/site.ts";
import { monsterGrid } from "../support/parts/badlands/playwright.ts";
import { quickAdd } from "../support/parts/quick-add/playwright.ts";
import { sitePanel } from "../support/parts/site-panel/playwright.ts";
import { test } from "../support/playwright/accessibility-fixtures.ts";
import { scanAccessibility } from "../support/playwright/accessibility-scan.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, type PageReadiness } from "../support/stable/playwright.ts";

// Contrast differs by theme, so the audit runs in each, at one width.
const VIEWPORT = { width: 1280, height: 720 } as const;
async function expectNoAccessibilityViolations(
  page: Page,
  state: string,
  readiness?: PageReadiness,
): Promise<void> {
  await test.step(`Audit: ${state}`, async () => {
    const problems = await scanAccessibility(page, readiness);
    expect.soft(problems, `${page.url()} — ${state}`).toStrictEqual([]);
  });
}

test.describe("accessibility", () => {
  for (const theme of THEMES) {
    test.describe(`in ${theme}`, () => {
      test.use({ viewport: VIEWPORT, theme });

      test("the Home page, the Badlands, the site panel and Quick Add have no violations", async ({
        account,
        page,
        testData,
      }) => {
        const grimoire = await testData.grimoire("Garden");
        await testData.task(grimoire, "Order seeds");
        await testData.task(grimoire, "Water plants", "daily");
        await logIn(page, account);
        await expect(
          page.getByRole(...named("heading", HOME_COPY.heading)),
        ).toBeVisible();
        await expectNoAccessibilityViolations(page, "Home with an open task", {
          title: HOME_COPY.title,
        });
        await click(page.getByRole(...named("link", FIGHTS_COPY.badlands)));
        await expect(
          page.getByRole(
            ...named("heading", FIGHTS_COPY.badlands, { level: 1 }),
          ),
        ).toBeVisible();
        await expectNoAccessibilityViolations(page, "Badlands with no fight", {
          title: pageTitle(FIGHTS_COPY.badlands),
          destination: monsterGrid(page),
        });
        await click(
          page.getByRole(...named("button", FIGHTS_COPY.fightMonster("Gnome"))),
        );
        await expectNoAccessibilityViolations(
          page,
          "Badlands with a Badlands fight",
          {
            title: pageTitle(FIGHTS_COPY.badlands),
            destination: page.getByRole(
              ...named("link", FIGHTS_COPY.fightOnHome),
            ),
          },
        );
        await click(page.getByRole(...named("link", FIGHTS_COPY.fightOnHome)));
        await expectNoAccessibilityViolations(page, "Home with a Fight card", {
          title: HOME_COPY.title,
          destination: page.getByRole(...named("meter", "Gnome’s hit points")),
        });
        const panel = await sitePanel.open(page);
        await expectNoAccessibilityViolations(page, "Site panel open");
        const add = await quickAdd.open(page, panel);
        await expect(quickAdd.text(add)).toBeVisible();
        await expectNoAccessibilityViolations(page, "Quick Add");
        await click(quickAdd.submitButton(add));
        await expect(
          add.getByText(QUICK_ADD_COPY.problem("empty")),
        ).toBeVisible();
        await expectNoAccessibilityViolations(
          page,
          "Quick Add with empty text",
        );
      });
    });
  }
});
