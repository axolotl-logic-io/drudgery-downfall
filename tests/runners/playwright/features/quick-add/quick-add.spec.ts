import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { quickAdd } from "#tests/runners/playwright/shared/parts/quick-add/playwright.ts";
import { revisit } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { pinnedPassage } from "#tests/runners/playwright/shared/stored-passages-test-kit.ts";
import { STARTING_PASSAGE } from "#tests/shared/create-grimoire-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

test.describe("adding a task with Quick Add", () => {
  test("saves it in the chosen passage, and not in Tasks", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Pottery");
    await pinnedPassage(account, grimoire.id, {
      name: "Sketches",
      type: "task",
    });
    const note = "Sketch the blue bowl";
    await logIn(page, account, `/grimoires/${grimoire.id}`);
    const dialog = await quickAdd.open(page);
    await quickAdd.add(dialog, note, "Sketches");
    const add = quickAdd.submitButton(dialog);
    await expect(dialog.getByRole("status")).toHaveText(
      t("quickAdd.savedToPassage", {
        passage: "Sketches",
        grimoire: grimoire.name,
      }),
    );
    await expect(add).toBeEnabled();
    await revisit(page, "reload");
    const sketches = page.getByRole(...named("list", "Sketches"));
    await expect(sketches.getByText(note, { exact: true })).toHaveCount(1);
    const tasks = page.getByRole(...named("list", STARTING_PASSAGE));
    await expect(tasks.getByText(note, { exact: true })).toHaveCount(0);
  });
});
