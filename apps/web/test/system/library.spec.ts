import { expect, type Locator, type Page } from "@playwright/test";
import { readPassages } from "@/server/writes/passages/passage-store.ts";
import { writePassageContents } from "@/server/writes/passages/spell-store.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { REORDER_COPY } from "@/shared/presentation/copy/reorder.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import {
  click,
  fill,
  focus,
  open,
  press,
  select,
} from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";

function pinned(page: Page): Locator {
  return page.getByRole(...named("region", LIBRARY_COPY.pinned));
}

test.describe("use_case_pin_grimoires", () => {
  test("pins a grimoire, changes its passages and saves its arrangement", async ({
    account,
    page,
    testData,
  }) => {
    const garden = await testData.quest("Garden");
    await testData.task(garden, "Order seeds");
    const ideas = (await readPassages(account.id, garden.id)).find(
      (list) => list.type === "plain",
    );
    requireTestCondition(ideas !== undefined, "The grimoire needs Ideas");
    await writePassageContents(account.id, garden.id, ideas.id, {
      kind: "add",
      text: "Try raised beds",
    });
    await logIn(page, account, "/library");
    await click(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.pin(garden.name)),
      ),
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
    await open(page, "/library");
    await expect(pinned(page).getByRole("heading", { level: 3 })).toHaveText([
      garden.name,
      "Life",
    ]);
    await expect(
      card.getByRole(...named("button", "Try raised beds")),
    ).toBeVisible();

    await click(
      card.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.unpin(garden.name)),
      ),
    );
    const rowPin = page.getByRole(
      ...named("button", GRIMOIRE_OVERVIEW_COPY.pin(garden.name)),
    );
    await expect(rowPin).toBeFocused();
    await expect(card).toHaveCount(0);
  });

  test("turns the grimoire’s pinned passages off and back on", async ({
    account,
    page,
    testData,
  }) => {
    const garden = await testData.quest("Garden");
    await testData.task(garden, "Water the plants");
    await logIn(page, account, "/library");
    await click(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.pin(garden.name)),
      ),
    );

    const card = pinned(page).getByRole(...named("region", garden.name));
    const task = card.getByRole(...named("button", "Water the plants"));
    const followsPins = page.getByRole(
      ...named("menuitemcheckbox", LIBRARY_COPY.followsPins),
    );
    await click(
      card.getByRole(...named("button", LIBRARY_COPY.showing("Tasks"))),
    );
    await expect(followsPins).toBeChecked();
    await click(followsPins);
    await expect(followsPins).not.toBeChecked();
    await expect(task).toHaveCount(0);
    await press(followsPins, "Escape");

    await open(page, "/library");
    await expect(task).toHaveCount(0);
    await click(
      card.getByRole(
        ...named("button", LIBRARY_COPY.showing(LIBRARY_COPY.noPassages)),
      ),
    );
    await expect(followsPins).not.toBeChecked();
    await click(followsPins);
    await expect(followsPins).toBeChecked();
    await expect(task).toBeVisible();
  });

  test("opens placement controls on the grimoire being moved", async ({
    account,
    page,
    testData,
  }) => {
    const garden = await testData.quest("Garden");
    const meadow = await testData.quest("Meadow");
    await logIn(page, account, "/library");
    await click(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.pin(meadow.name)),
      ),
    );
    await click(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.pin(garden.name)),
      ),
    );

    const card = pinned(page).getByRole(...named("region", garden.name));
    const handle = card.getByRole(
      ...named("button", REORDER_COPY.reorder(garden.name)),
    );
    await click(handle);
    const aboveLife = card.getByRole(
      ...named("button", REORDER_COPY.place("above", "Life")),
    );
    await expect(aboveLife).toBeVisible();
    const target = card.getByRole(
      ...named("combobox", REORDER_COPY.relativeTo),
    );
    await select(target, { label: meadow.name });
    const leftOfMeadow = card.getByRole(
      ...named("button", REORDER_COPY.place("left", meadow.name)),
    );
    await click(leftOfMeadow);
    await expect(handle).toBeFocused();
    await expect(target).toHaveCount(0);
    await expect(pinned(page).getByText(REORDER_COPY.reordered)).toBeAttached();

    await open(page, "/library");
    await expect(pinned(page).getByRole("heading", { level: 3 })).toHaveText([
      "Life",
      garden.name,
      meadow.name,
    ]);
  });
});

test.describe("use_case_find_grimoire", () => {
  test("finds spells, checks off a task, offers Undo and clears the address", async ({
    account,
    page,
    testData,
  }) => {
    const garden = await testData.quest("Garden");
    await testData.task(garden, "Order seeds");
    const ideas = (await readPassages(account.id, garden.id)).find(
      (list) => list.type === "plain",
    );
    requireTestCondition(ideas !== undefined, "The grimoire needs Ideas");
    await writePassageContents(account.id, garden.id, ideas.id, {
      kind: "add",
      text: "Share seeds",
    });
    await logIn(page, account, "/library");

    const search = page.getByRole(...named("searchbox", LIBRARY_COPY.search));
    await press(page, LIBRARY_COPY.shortcut);
    await expect(search).toBeFocused();
    await fill(search, "SEEDS");
    await expect(page).toHaveURL("/library?q=SEEDS");
    await expect(pinned(page)).toHaveCount(0);
    const results = page.getByRole(...named("region", LIBRARY_COPY.results));
    await expect(
      results.getByText("Share seeds", { exact: true }),
    ).toBeVisible();
    const task = results.getByRole("checkbox");
    await click(task);
    await expect(task).toBeChecked();
    await click(page.getByRole(...named("button", PASSAGES_COPY.undo)));
    await expect(task).not.toBeChecked();
    await press(search, "Escape");
    await expect(page).toHaveURL("/library");
    await expect(pinned(page)).toBeVisible();
  });
});
