// Issue #1531's create and rename scenarios through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import { ownLife } from "./life-test-kit.ts";

const NAME_TAKEN = "Life already has a passage named Tasks.";
const NEW_PASSAGE: typeof GRIMOIRE_OVERVIEW_COPY.newPassage =
  GRIMOIRE_OVERVIEW_COPY.newPassage;

async function lifeOf(account: User): Promise<GrimoireId> {
  await ensureLife(account.id);
  return (await ownLife(account.id)).id;
}

function nameField(form: Locator): Locator {
  return form.getByRole(...named("textbox", PASSAGES_COPY.fields.name));
}

async function createPassage(page: Page, name: string): Promise<Locator> {
  await click(
    page.getByRole(
      ...named("button", GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage),
    ),
  );
  const kind = page.getByRole(...named("dialog", NEW_PASSAGE.title));
  await click(kind.getByRole(...named("button", NEW_PASSAGE.next)));
  const details = page.getByRole(
    ...named("dialog", NEW_PASSAGE.titleOf("task")),
  );
  await fill(nameField(details), name);
  await click(details.getByRole(...named("button", NEW_PASSAGE.create)));
  return details;
}

test.describe("use_case_set_up_passage", () => {
  test("a new list can't reuse a name", async ({ account, page }) => {
    const life = await lifeOf(account);
    const draft = "  tasks  ";
    await logIn(page, account, `/grimoires/${life}`);

    const dialog = await createPassage(page, draft);

    await expect(dialog.getByText(NAME_TAKEN)).toBeVisible();
    await expect(nameField(dialog)).toHaveValue(draft);
    expect(
      (await readPassages(account.id, life)).map(({ name }) => name),
    ).toStrictEqual(["Tasks", "Ideas", "Prophecies"]);
  });

  test("a rename can't reuse a name", async ({ account, page }) => {
    const life = await lifeOf(account);
    const ideas = (await readPassages(account.id, life)).find(
      ({ name }) => name === "Ideas",
    );
    requireTestCondition(ideas !== undefined, "Life has no Ideas list");
    await logIn(page, account, `/grimoires/${life}?section=${ideas.id}`);
    await click(page.getByRole(...named("button", PASSAGES_COPY.settings)));
    const settings = page.getByRole(...named("form", PASSAGES_COPY.settings));
    await fill(nameField(settings), "Tasks");
    await click(settings.getByRole(...named("button", PASSAGES_COPY.save)));

    await expect(settings.getByText(NAME_TAKEN)).toBeVisible();
    await expect(nameField(settings)).toHaveValue("Tasks");
    expect(
      (await readPassages(account.id, life)).map(({ name }) => name),
    ).toStrictEqual(["Tasks", "Ideas", "Prophecies"]);
  });

  test("another quest can use the name", async ({
    account,
    page,
    testData,
  }) => {
    await lifeOf(account);
    const quest = await testData.quest("Learn Portuguese");
    const [tasks] = await readPassages(account.id, quest.id);
    requireTestCondition(
      tasks?.name === "Tasks",
      "The quest has no starting Tasks list",
    );
    await savePassage(
      account.id,
      quest.id,
      { name: "Practice", type: "task" },
      { listId: tasks.id },
    );
    await logIn(page, account, `/grimoires/${quest.id}`);

    const dialog = await createPassage(page, "Tasks");

    await expect(dialog).toBeHidden();
    expect(
      (await readPassages(account.id, quest.id)).map(({ name }) => name),
    ).toStrictEqual(["Practice", "Ideas", "Tasks"]);
  });
});
