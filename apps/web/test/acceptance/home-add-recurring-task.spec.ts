// Home's recurring task scenarios through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { ensureLife } from "@/server/db/features/grimoires/grimoire-writes.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { test as base } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill, open } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { readPassages } from "../support/test-database/page-reads-test-kit.ts";
import { ownLife } from "./life-test-kit.ts";

const CALL = "Call Mum";
const CLEAN = "Clean the bathroom";

interface Destination {
  readonly questId: GrimoireId;
  readonly id: PassageId;
}

async function passageNamed(
  user: User,
  questId: GrimoireId,
  name: string,
): Promise<Destination> {
  const list = (await readPassages(user.id, questId)).find(
    (row) => row.name === name,
  );
  requireTestCondition(list !== undefined, `No list named ${name}`);
  return { id: list.id, questId };
}

async function makeRecurring(
  user: User,
  list: Destination,
  text: string,
  cadence: Cadence,
): Promise<void> {
  const added = await writePassageContents(user.id, list.questId, list.id, {
    kind: "add",
    text,
    cadence,
  });
  requireTestCondition(added.result === "saved", `Could not add task ${text}`);
}

interface Background {
  readonly tasksLabel: string;
  readonly choresLabel: string;
  readonly tasks: Destination;
  readonly chores: Destination;
}

const test = base.extend<{ background: Background }>({
  background: async (
    {
      account,
      testData,
    }: { readonly account: User; readonly testData: TestData },
    use: (background: Background) => Promise<void>,
  ): Promise<void> => {
    await ensureLife(account.id);
    const life = await ownLife(account.id);
    const tasks = await passageNamed(account, life.id, "Tasks");
    await makeRecurring(account, tasks, CALL, "weekly");

    const garden = await testData.quest("Garden");
    const starting = await passageNamed(account, garden.id, "Tasks");
    const ideas = await passageNamed(account, garden.id, "Ideas");
    const chores = await savePassage(
      account.id,
      garden.id,
      { name: "Chores", type: "task" },
      { listId: starting.id },
    );
    requireTestCondition(
      typeof chores === "object" && "id" in chores,
      "Garden has no Chores list",
    );
    await savePassage(account.id, garden.id, {
      name: "Planting",
      type: "task",
    });
    await savePassage(
      account.id,
      garden.id,
      { name: "Seeds", type: "tally" },
      { listId: ideas.id },
    );
    await use({
      tasksLabel: HOME_COPY.passageName(life.name, "Tasks"),
      choresLabel: HOME_COPY.passageName(garden.name, chores.name),
      tasks,
      chores: { id: chores.id, questId: garden.id },
    });
  },
});

function card(page: Page, cadence: Cadence): Locator {
  return page.getByRole(
    ...named("region", CADENCE_COPY.words(cadence).heading),
  );
}

async function addDialog(page: Page, cadence: Cadence): Promise<Locator> {
  const selected = card(page, cadence);
  await click(
    selected.getByRole(...named("button", HOME_COPY.addTask(cadence))),
  );
  return page.getByRole(...named("dialog", HOME_COPY.addTask(cadence)));
}

function field(row: Locator): Locator {
  return row.getByRole(...named("textbox", HOME_COPY.taskField));
}

function passagePage(list: Destination): string {
  return `/grimoires/${list.questId}?section=${list.id}`;
}

test.describe("use_case_home_add_recurring_task", () => {
  test("adds a weekly task to the default list", {
    tag: "@keyboard-focus",
  }, async ({ account, background, page }) => {
    await logIn(page, account);
    const row = await addDialog(page, "weekly");
    await expect(field(row)).toBeFocused();
    await fill(field(row), CLEAN);
    await click(row.getByRole(...named("button", HOME_COPY.add)));

    const life = card(page, "weekly")
      .getByRole("rowgroup")
      .filter({ has: page.getByRole(...named("link", "Life")) });
    await expect(life.getByRole(...named("rowheader", CLEAN))).toBeVisible();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: HOME_COPY.taskAdded(CLEAN, "Life", "Tasks") }),
    ).toHaveText(HOME_COPY.taskAdded(CLEAN, "Life", "Tasks"));
    await expect(row).toBeHidden();
    await expect(
      card(page, "weekly").getByRole(
        ...named("button", HOME_COPY.addTask("weekly")),
      ),
    ).toBeFocused();

    await open(page, passagePage(background.tasks));
    const task = page.getByRole("listitem").filter({ hasText: CLEAN });
    await expect(
      task.getByRole(...named("img", CADENCE_COPY.repeats("weekly"))),
    ).toBeVisible();
  });
});
