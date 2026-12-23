// Home's recurring task scenarios through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { test as base } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill, open } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import {
  savedPassage,
  type TestData,
} from "../support/test-database/data-test-kit.ts";
import { readPassages } from "../support/test-database/page-reads-test-kit.ts";

const HOUSE = "House";
const CALL = "Call Mum";
const CLEAN = "Clean the bathroom";

interface Destination {
  readonly grimoireId: GrimoireId;
  readonly id: PassageId;
}

async function passageNamed(
  user: User,
  grimoireId: GrimoireId,
  name: string,
): Promise<Destination> {
  const passage = (await readPassages(user.id, grimoireId)).find(
    (row) => row.name === name,
  );
  requireTestCondition(passage !== undefined, `No passage named ${name}`);
  return { id: passage.id, grimoireId };
}

async function makeRecurring(
  user: User,
  passage: Destination,
  text: string,
  cadence: Cadence,
): Promise<void> {
  const added = await writePassageContents(
    user.id,
    passage.grimoireId,
    passage.id,
    {
      kind: "add",
      text,
      cadence,
    },
  );
  requireTestCondition(added.kind === "saved", `Could not add task ${text}`);
}

interface Background {
  readonly tasks: Destination;
}

const test = base.extend<{ background: Background }>({
  background: async (
    {
      account,
      testData,
    }: { readonly account: User; readonly testData: TestData },
    use: (background: Background) => Promise<void>,
  ): Promise<void> => {
    const house = await testData.grimoire(HOUSE);
    const tasks = await passageNamed(account, house.id, "Tasks");
    await makeRecurring(account, tasks, CALL, "weekly");

    const garden = await testData.grimoire("Garden");
    const starting = await passageNamed(account, garden.id, "Tasks");
    const ideas = await passageNamed(account, garden.id, "Ideas");
    await savedPassage(
      account.id,
      garden.id,
      { name: "Chores", type: "task" },
      { passageId: starting.id },
    );
    await savePassage(account.id, garden.id, {
      name: "Planting",
      type: "task",
    });
    await savePassage(
      account.id,
      garden.id,
      { name: "Seeds", type: "tally" },
      { passageId: ideas.id },
    );
    await use({ tasks });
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

function passagePage(passage: Destination): string {
  return `/grimoires/${passage.grimoireId}?section=${passage.id}`;
}

test.describe("adding a recurring task on Home", () => {
  test("adds a weekly task to the default passage", {
    tag: "@keyboard-focus",
  }, async ({ account, background, page }) => {
    await logIn(page, account);
    const row = await addDialog(page, "weekly");
    await expect(field(row)).toBeFocused();
    await fill(field(row), CLEAN);
    await click(row.getByRole(...named("button", HOME_COPY.add)));

    const house = card(page, "weekly")
      .getByRole("rowgroup")
      .filter({ has: page.getByRole(...named("link", HOUSE)) });
    await expect(house.getByRole(...named("rowheader", CLEAN))).toBeVisible();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: HOME_COPY.taskAdded(CLEAN, HOUSE, "Tasks") }),
    ).toHaveText(HOME_COPY.taskAdded(CLEAN, HOUSE, "Tasks"));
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
