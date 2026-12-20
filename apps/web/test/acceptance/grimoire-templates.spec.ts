// Issue #1325's scenarios through the built site. The sign-up scenario
// for Life is in life-dates-list.spec.ts.

import { expect, type Locator, type Page } from "@playwright/test";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { readSpellsNow } from "@/server/reads/passages/spell-reads.ts";
import { parseGrimoireId } from "@/shared/domain/ids.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/shared/presentation/copy/grimoires.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";

const TASKS_HEADING = /^Tasks\b/u;
const STARTER = "Starter";

async function openNewGrimoire(page: Page): Promise<Locator> {
  await click(page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)));
  return page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title));
}

async function next(
  page: Page,
  choice: Locator,
  name: string,
): Promise<Locator> {
  await click(choice.getByRole(...named("button", NEW_GRIMOIRE_COPY.next)));
  return page.getByRole(
    ...named("dialog", NEW_GRIMOIRE_COPY.detailsTitle(name)),
  );
}

function nameField(details: Locator): Locator {
  return details.getByRole(...named("textbox", NEW_GRIMOIRE_COPY.nameLabel));
}

async function start(details: Locator): Promise<void> {
  await click(details.getByRole(...named("button", NEW_GRIMOIRE_COPY.start)));
}

function taskRow(page: Page, text: string): Locator {
  return page
    .getByRole(...named("region", TASKS_HEADING))
    .getByRole("listitem")
    .filter({ hasText: text });
}

test.describe("use_case_new_grimoire", () => {
  test("a Starter quest supplies its lists and tasks", async ({
    account,
    page,
  }) => {
    await logIn(page, account, "/library");
    const details = await next(page, await openNewGrimoire(page), STARTER);
    await fill(nameField(details), "Thesis");
    await start(details);

    await expect(taskRow(page, "Add a task")).toBeVisible();

    const questId = parseGrimoireId(
      new URL(page.url()).pathname.split("/").at(-1) ?? "",
    );
    requireTestCondition(questId !== undefined, "The quest did not open");
    const passages = await readPassages(account.id, questId);
    expect(passages.map(({ name, type }) => [name, type])).toStrictEqual([
      ["Tasks", "task"],
      ["Ideas", "plain"],
      ["Prophecies", "date"],
    ]);
    const [tasks, ideas, dates] = passages;
    requireTestCondition(
      tasks !== undefined && ideas !== undefined && dates !== undefined,
      "Starter has missing lists",
    );
    const items = await readSpellsNow(account.id, questId, tasks.id);
    expect(
      items.map(({ text, taskNumber, checkedOff, recurring }) => ({
        text,
        taskNumber,
        checkedOff,
        recurring,
      })),
    ).toStrictEqual([
      {
        text: "Add a task",
        taskNumber: 1,
        checkedOff: false,
        recurring: false,
      },
      {
        text: "Add an idea",
        taskNumber: 2,
        checkedOff: false,
        recurring: false,
      },
      {
        text: "Add a prophecy",
        taskNumber: 3,
        checkedOff: false,
        recurring: false,
      },
    ]);
    await expect(
      readSpellsNow(account.id, questId, ideas.id),
    ).resolves.toStrictEqual([]);
    await expect(
      readSpellsNow(account.id, questId, dates.id),
    ).resolves.toStrictEqual([]);

    await click(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.addTo("task", "Tasks")),
      ),
    );
    const adder = page.getByRole(
      ...named("dialog", GRIMOIRE_OVERVIEW_COPY.addTo("task", "Tasks")),
    );
    await fill(
      adder.getByRole(
        ...named("textbox", GRIMOIRE_OVERVIEW_COPY.adder.text("task")),
      ),
      "Outline the chapter",
    );
    await click(
      adder.getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.adder.add)),
    );
    const added = taskRow(page, "Outline the chapter");
    await click(
      added.getByRole(...named("button", PASSAGES_COPY.actions("task"))),
    );
    await expect(page.getByRole("menu").getByText("Task #4")).toBeVisible();
  });
});
