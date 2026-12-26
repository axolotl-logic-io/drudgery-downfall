import { expect, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  open as openPage,
  press,
  revisit,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { savedPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { essayPath } from "@/client/shared/features/essays/essay-path.ts";
import { HTTP_STATUS } from "@/server/constants/http-status.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";

const GARD_SEARCH = /[?&]q=Gard(?:&|$)/u;

function trailHeading(page: Page): ReturnType<Page["getByRole"]> {
  return page
    .getByRole(...named("region", t("site.breadcrumbs")))
    .getByRole("heading", { level: 1 });
}

async function expectTrail(
  page: Page,
  heading: string,
  parents: readonly string[],
): Promise<void> {
  await expect(trailHeading(page)).toHaveText(heading);
  const links = page
    .getByRole(...named("navigation", t("site.breadcrumbs")))
    .getByRole("link");
  await expect(links).toHaveText([...parents]);
}

function listedGrimoires(page: Page): ReturnType<Page["getByRole"]> {
  return page.getByRole(...named("region", t("grimoiresPage.all")));
}

test.describe("the browser's Back and Forward buttons", () => {
  test("the trail band stays in step with the page on Back and Forward", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Garden");
    await testData.task(grimoire, "Order seeds");
    await logIn(page, account);
    const settings = page
      .getByRole("banner")
      .getByRole(...named("button", t("grimoire.settings")));

    await test.step("going forward through the site", async () => {
      await click(page.getByRole(...named("link", t("grimoiresPage.name"))));
      await expectTrail(page, t("grimoiresPage.name"), [t("home.heading")]);
      await expect(page).toHaveTitle(
        t("site.pageTitle", { page: t("grimoiresPage.name") }),
      );
      await click(listedGrimoires(page).getByRole(...named("link", "Garden")));
      await expectTrail(page, "Garden", [
        t("home.heading"),
        t("grimoiresPage.name"),
      ]);
      await expect(settings).toBeVisible();
      await click(page.getByRole(...named("link", t("home.heading"))));
      await expectTrail(page, t("home.heading"), []);
      await expect(settings).toHaveCount(0);
    });

    await test.step("going back walks the trail band back", async () => {
      await revisit(page, "back");
      await expectTrail(page, "Garden", [
        t("home.heading"),
        t("grimoiresPage.name"),
      ]);
      await expect(settings).toBeVisible();
      await revisit(page, "back");
      await expectTrail(page, t("grimoiresPage.name"), [t("home.heading")]);
      await expect(settings).toHaveCount(0);
    });

    await test.step("going forward walks it forward again", async () => {
      await revisit(page, "forward");
      await expectTrail(page, "Garden", [
        t("home.heading"),
        t("grimoiresPage.name"),
      ]);
      await expect(settings).toBeVisible();
      await revisit(page, "forward");
      await expectTrail(page, t("home.heading"), []);
    });

    await expect(page).toHaveURL("/");
  });
});

test.describe("a search on the Grimoires page", () => {
  test("going Back from a found grimoire brings the search back, and typing added no steps to Back", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Garden");
    await logIn(page, account);
    await click(page.getByRole(...named("link", t("grimoiresPage.name"))));
    const search = page.getByRole(
      ...named("searchbox", t("grimoiresPage.search")),
    );
    await search.pressSequentially("Gard");
    await expect(page).toHaveURL(GARD_SEARCH);

    await click(page.getByRole(...named("link", grimoire.name)));
    await expectTrail(page, grimoire.name, [
      t("home.heading"),
      t("grimoiresPage.name"),
    ]);
    await revisit(page, "back");

    await expect(page).toHaveURL(GARD_SEARCH);
    await expect(search).toHaveValue("Gard");
    const found = page.getByRole(...named("link", grimoire.name));
    await expect(found).toBeVisible();
    await click(page.getByRole(...named("button", t("search.clear"))));
    await expect(listedGrimoires(page)).toBeVisible();
    await expect(page).toHaveURL("/grimoires");

    await revisit(page, "back");
    await expectTrail(page, t("home.heading"), []);
  });
});

test.describe("an address that names no grimoire", () => {
  test("going Back from a missing grimoire brings the Grimoires page back whole", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Garden");
    await testData.task(grimoire, "Order seeds");
    await logIn(page, account);
    await click(page.getByRole(...named("link", t("grimoiresPage.name"))));
    await expectTrail(page, t("grimoiresPage.name"), [t("home.heading")]);
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Garden")),
    ).toBeVisible();
    const response = await openPage(page, "/grimoires/no-such-grimoire");
    expect(response?.status()).toBe(HTTP_STATUS.ok);
    await expect(
      page.getByRole(...named("heading", t("problems.notFoundHeading"))),
    ).toBeVisible();

    await revisit(page, "back");

    await expectTrail(page, t("grimoiresPage.name"), [t("home.heading")]);
    await expect(
      page.getByRole(...named("heading", t("problems.notFoundHeading"))),
    ).toHaveCount(0);
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Garden")),
    ).toBeVisible();
  });
});

test.describe("a paragraph of an essay", () => {
  test("going Back to it from another page returns the caret to its place", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Delta history");
    const essay = await savedPassage(account.id, grimoire.id, {
      type: "essay",
      name: "River towns",
    });
    const address = { grimoireId: grimoire.id, essayId: essay.id };
    await saveParagraph(account.id, address, {
      place: { kind: "end" },
      text: "Levees held",
    });
    await logIn(page, account, essayPath(address));
    await click(page.getByRole(...named("link", "Levees held")));
    const field = page.getByRole(...named("textbox", t("essay.paragraphText")));
    await expect(field).toBeFocused();
    await press(field, "Home");
    await press(field, "ArrowRight");
    await click(page.getByRole(...named("link", t("home.heading"))));
    await expectTrail(page, t("home.heading"), []);

    await revisit(page, "back");
    await expect(field).toBeFocused();
    await page.keyboard.type("+");

    await expect(field).toHaveText("L+evees held");
  });
});
