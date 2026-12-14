import { expect, type Locator, type Page } from "@playwright/test";
import { writeListContents } from "@/lists/list-item-store.ts";
import { readLists } from "@/lists/list-store.ts";
import { LIBRARY_COPY } from "@/ui/copy/library.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";
import { QUEST_OVERVIEW_COPY } from "@/ui/copy/quest-overview.ts";
import { REORDER_COPY } from "@/ui/copy/reorder.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import {
  click,
  fill,
  focus,
  open,
  press,
} from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";

function pinned(page: Page): Locator {
  return page.getByRole(...named("region", LIBRARY_COPY.pinned));
}

test.describe("use_case_pin_quests", () => {
  test("pins a grimoire, changes its passages and saves its arrangement", async ({
    account,
    page,
    testData,
  }) => {
    const garden = await testData.quest("Garden");
    await testData.task(garden, "Order seeds");
    const ideas = (await readLists(account.id, garden.id)).find(
      (list) => list.type === "plain",
    );
    requireTestCondition(ideas !== undefined, "The grimoire needs Ideas");
    await writeListContents(account.id, garden.id, ideas.id, {
      kind: "add",
      text: "Try raised beds",
    });
    await logIn(page, account, "/quests");
    await click(
      page.getByRole(...named("button", QUEST_OVERVIEW_COPY.pin(garden.name))),
    );
    const card = pinned(page).getByRole(...named("region", garden.name));
    await expect(
      card.getByRole(...named("button", "Order seeds")),
    ).toBeVisible();
    await click(
      card.getByRole(...named("button", LIBRARY_COPY.showing("Tasks"))),
    );
    const choice = page.getByRole(...named("menuitemcheckbox", ideas.name));
    await click(choice);
    await press(choice, "Escape");
    await expect(
      card.getByRole(...named("button", "Try raised beds")),
    ).toBeVisible();

    const handle = card.getByRole(
      ...named("button", REORDER_COPY.reorder(garden.name)),
    );
    await focus(handle);
    await press(handle, "ArrowUp");
    await expect(pinned(page).getByText(REORDER_COPY.reordered)).toBeAttached();
    await open(page, "/quests");
    await expect(pinned(page).getByRole("heading", { level: 3 })).toHaveText([
      garden.name,
      "Life",
    ]);
    await expect(
      card.getByRole(...named("button", "Try raised beds")),
    ).toBeVisible();

    await click(
      card.getByRole(
        ...named("button", QUEST_OVERVIEW_COPY.unpin(garden.name)),
      ),
    );
    const rowPin = page.getByRole(
      ...named("button", QUEST_OVERVIEW_COPY.pin(garden.name)),
    );
    await expect(rowPin).toBeFocused();
    await expect(card).toHaveCount(0);
  });
});

test.describe("use_case_find_quest", () => {
  test("finds spells, checks off a task, offers Undo and clears the address", async ({
    account,
    page,
    testData,
  }) => {
    const garden = await testData.quest("Garden");
    await testData.task(garden, "Order seeds");
    const ideas = (await readLists(account.id, garden.id)).find(
      (list) => list.type === "plain",
    );
    requireTestCondition(ideas !== undefined, "The grimoire needs Ideas");
    await writeListContents(account.id, garden.id, ideas.id, {
      kind: "add",
      text: "Share seeds",
    });
    await logIn(page, account, "/quests");

    const search = page.getByRole(...named("searchbox", LIBRARY_COPY.search));
    await press(page, LIBRARY_COPY.shortcut);
    await expect(search).toBeFocused();
    await fill(search, "SEEDS");
    await expect(page).toHaveURL("/quests?q=SEEDS");
    await expect(pinned(page)).toHaveCount(0);
    const results = page.getByRole(...named("region", LIBRARY_COPY.results));
    await expect(
      results.getByText("Share seeds", { exact: true }),
    ).toBeVisible();
    const task = results.getByRole("checkbox");
    await click(task);
    await expect(task).toBeChecked();
    await click(page.getByRole(...named("button", LISTS_COPY.undo)));
    await expect(task).not.toBeChecked();
    await press(search, "Escape");
    await expect(page).toHaveURL("/quests");
    await expect(pinned(page)).toBeVisible();
  });
});
