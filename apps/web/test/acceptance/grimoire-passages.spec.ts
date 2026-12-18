// The scenarios in issue #1364, through the built site.
import { expect } from "@playwright/test";
import type { Route } from "next";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { EDITABLE_LIST_COPY } from "@/shared/presentation/copy/editable-list.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { test as base } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill, open } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";

const TASK = "Draft chapter 2";
const EDITED = "Draft chapter two";
interface Thesis {
  readonly questId: GrimoireId;
  readonly tasks: Route;
}

const test = base.extend<{ readonly thesis: Thesis }>({
  thesis: async (
    {
      account,
      testData,
    }: { readonly account: User; readonly testData: TestData },
    use: (thesis: Thesis) => Promise<void>,
  ): Promise<void> => {
    const quest = await testData.quest("Thesis");
    const [tasks] = await readPassages(account.id, quest.id);
    requireTestCondition(tasks !== undefined, "Thesis has Tasks");
    await testData.task(quest, TASK);
    const address = { questId: quest.id, listId: tasks.id };
    await use({
      questId: quest.id,
      tasks: grimoirePath(address.questId, address.listId),
    });
  },
});

test.describe("use_case_grimoire_passages", () => {
  test("editing an item's text from the list", async ({
    account,
    page,
    thesis,
  }) => {
    await logIn(page, account, thesis.tasks);
    const edit = PASSAGES_COPY.editSpell("task");
    await click(
      page.getByRole(...named("button", EDITABLE_LIST_COPY.edit(edit, TASK))),
    );
    const dialog = page.getByRole(...named("dialog", edit));
    await fill(dialog.getByRole("textbox"), EDITED);
    await click(dialog.getByRole(...named("button", PASSAGES_COPY.saveEdit)));
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(thesis.tasks);
    await open(page, `/grimoires/${thesis.questId}`);
    await expect(
      page.getByRole(...named("button", EDITABLE_LIST_COPY.edit(edit, EDITED))),
    ).toBeVisible();
  });

  test("the action menu opens the same edit dialog", async ({
    account,
    page,
    thesis,
  }) => {
    await logIn(page, account, thesis.tasks);
    const row = page.getByRole("listitem").filter({ hasText: TASK });
    await click(
      row.getByRole(...named("button", PASSAGES_COPY.actions("task"))),
    );
    const menu = row.getByRole("menu");
    const edit = PASSAGES_COPY.editSpell("task");
    await click(menu.getByRole(...named("menuitem", edit)));
    const dialog = page.getByRole(...named("dialog", edit));
    const field = dialog.getByRole("textbox");
    await expect(field).toHaveValue(TASK);
    await fill(field, EDITED);
    await click(dialog.getByRole(...named("button", PASSAGES_COPY.cancel)));
    await expect(dialog).toBeHidden();
    await expect(row).toContainText(TASK);
    await expect(row).not.toContainText(EDITED);
  });

  test("a user outside the quest can't see its scroll", async ({
    otherAccount,
    page,
    thesis,
  }) => {
    await logIn(page, otherAccount, thesis.tasks);
    await expect(
      page.getByRole(...named("heading", PROBLEMS_COPY.notFoundHeading)),
    ).toBeVisible();
  });
});
