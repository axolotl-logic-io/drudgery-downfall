import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  revisit,
  select,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { pinnedPassage } from "#tests/runners/playwright/shared/stored-passages-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";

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
      ...named("button", GRIMOIRE_COPY.settings),
    );
    await click(
      page
        .getByRole(...named("region", PASSAGES_COPY.kinds.task))
        .getByRole(...named("link", PASSAGES_COPY.kinds.task)),
    );
    // The overview shows the same Tasks passage and row, so the passage page
    // must have replaced it before the row's menu opens, or the menu goes with
    // it.
    const back = page
      .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
      .getByRole(...named("link", grimoire.name));
    await expect(back).toBeVisible();
    await expect(settings).toHaveCount(0);
    const tasks = page.getByRole(...named("list", PASSAGES_COPY.kinds.task));
    const taskRow = tasks.getByRole("listitem").filter({ hasText: task.text });
    const actions = taskRow.getByRole(
      ...named("button", PASSAGES_COPY.actions(task.text)),
    );
    await click(actions);
    await click(page.getByRole(...named("menuitem", PASSAGES_COPY.move.menu)));

    const move = page.getByRole(...named("dialog", PASSAGES_COPY.move.title));
    await select(
      move.getByRole(...named("combobox", PASSAGES_COPY.fields.passage)),
      {
        label: "Errands",
      },
    );
    await click(move.getByRole(...named("button", PASSAGES_COPY.move.title)));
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
