import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  revisit,
  select,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { pinnedPassage } from "#tests/runners/playwright/shared/stored-passages-test-kit.ts";
import { STARTING_PASSAGE } from "#tests/shared/create-grimoire-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

test.describe("moving a task", () => {
  test("takes it out of the first passage and keeps it in the second after a reload", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Travel");
    const task = await testData.task(grimoire, "Renew the passport");
    await pinnedPassage(account, grimoire.id, {
      name: "Errands",
      type: "task",
    });
    await logIn(page, account, `/grimoires/${grimoire.id}`);
    const header = page.getByRole("banner");
    const settings = header.getByRole(
      ...named("button", t("grimoire.settings")),
    );
    await click(
      page
        .getByRole(...named("region", STARTING_PASSAGE))
        .getByRole(...named("link", STARTING_PASSAGE)),
    );
    const back = page
      .getByRole(...named("navigation", t("site.breadcrumbs")))
      .getByRole(...named("link", grimoire.name));
    await expect(back).toBeVisible();
    await expect(settings).toHaveCount(0);
    await expect(
      header.getByRole(...named("button", t("passages.settings"))),
    ).toBeVisible();
    const tasks = page.getByRole(...named("list", STARTING_PASSAGE));
    const taskRow = tasks.getByRole("listitem").filter({ hasText: task.text });
    const actions = taskRow.getByRole(
      ...named("button", t("passages.actions", { text: task.text })),
    );
    await click(actions);
    await click(page.getByRole(...named("menuitem", t("taskWords.move.menu"))));

    const move = page.getByRole(...named("dialog", t("taskWords.move.title")));
    await select(
      move.getByRole(...named("combobox", t("passages.fields.passage"))),
      {
        label: "Errands",
      },
    );
    await click(move.getByRole(...named("button", t("taskWords.move.title"))));
    await expect(taskRow).toHaveCount(0);
    await click(back);
    await expect(settings).toBeVisible();
    const errands = page.getByRole(...named("list", "Errands"));
    const moved = errands.getByText(task.text, { exact: true });
    await expect(moved).toBeVisible();
    await revisit(page, "reload");
    await expect(moved).toHaveCount(1);
    await expect(taskRow).toHaveCount(0);
  });
});
