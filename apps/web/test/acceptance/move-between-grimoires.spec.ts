// The scenarios in issue #1529, through the built site.
import { expect } from "@playwright/test";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { EDITABLE_LIST_COPY } from "@/copy/features/passages/editable-list.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { STARTING_TASKS_NAME } from "@/data/features/grimoires/grimoire-templates.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { test as base } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill, open, select } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { readPassages } from "../support/test-database/page-reads-test-kit.ts";

const PHRASEBOOK = "Buy a Portuguese phrasebook";

interface Pages {
  readonly notebook: string;
  readonly ideasId: string;
  readonly tasks: string;
  readonly ideas: string;
  readonly portuguese: string;
  readonly portugueseTasks: string;
}

const test = base.extend<{ readonly pages: Pages }>({
  pages: async (
    {
      account,
      testData,
    }: { readonly account: User; readonly testData: TestData },
    use: (pages: Pages) => Promise<void>,
  ): Promise<void> => {
    const notebook = await testData.quest("Notebook");
    const portuguese = await testData.quest("Learn Portuguese");
    const [tasks, ideas] = await readPassages(account.id, notebook.id);
    const [portugueseTasks] = await readPassages(account.id, portuguese.id);
    requireTestCondition(
      tasks !== undefined &&
        ideas !== undefined &&
        portugueseTasks !== undefined,
      "The starting lists are present",
    );
    await ["First task", "Second task", "Third task", PHRASEBOOK].reduce(
      async (previous, text) => {
        await previous;
        await writePassageContents(account.id, notebook.id, tasks.id, {
          kind: "add",
          text,
        });
      },
      Promise.resolve(),
    );
    await [
      "Review flashcards",
      "Listen to the podcast",
      "Chapter 3 exercises",
    ].reduce(async (previous, text) => {
      await previous;
      await testData.task(portuguese, text);
    }, Promise.resolve());
    await writePassageContents(account.id, notebook.id, ideas.id, {
      kind: "add",
      text: "Read more poetry",
    });

    await use({
      notebook: `/grimoires/${notebook.id}`,
      ideasId: ideas.id,
      tasks: `/grimoires/${notebook.id}?section=${tasks.id}`,
      ideas: `/grimoires/${notebook.id}?section=${ideas.id}`,
      portuguese: `/grimoires/${portuguese.id}`,
      portugueseTasks: `/grimoires/${portuguese.id}?section=${portugueseTasks.id}`,
    });
  },
});

test.describe("use_case_move_passage", () => {
  test("moving a list to another quest", async ({ account, page, pages }) => {
    await logIn(page, account, pages.ideas);
    await click(page.getByRole(...named("button", PASSAGES_COPY.settings)));
    await select(
      page.getByRole(...named("combobox", PASSAGES_COPY.fields.quest)),
      {
        label: "Learn Portuguese",
      },
    );
    await expect(
      page.getByText(
        "Ideas and its 1 task will leave Notebook for Learn Portuguese.",
        { exact: true },
      ),
    ).toBeVisible();
    await click(page.getByRole(...named("button", PASSAGES_COPY.save)));
    // Learn Portuguese starts with its own Ideas list.
    await expect(
      page.getByText(
        PASSAGES_COPY.nameTaken({
          grimoireName: "Learn Portuguese",
          passageName: "Ideas",
        }),
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("combobox", PASSAGES_COPY.fields.quest)),
    ).toHaveValue("Learn Portuguese");
    await expect(
      page.getByRole(...named("textbox", PASSAGES_COPY.fields.name)),
    ).toHaveValue("Ideas");
    await fill(
      page.getByRole(...named("textbox", PASSAGES_COPY.fields.name)),
      "Poetry",
    );
    await click(page.getByRole(...named("button", PASSAGES_COPY.save)));
    const movedPassage = `${pages.portuguese}?section=${pages.ideasId}`;
    await expect(page).toHaveURL(movedPassage);
    await expect(
      page
        .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
        .getByRole(...named("link", "Learn Portuguese")),
    ).toHaveAttribute("href", pages.portuguese);
    await expect(
      page.getByRole(
        ...named(
          "button",
          EDITABLE_LIST_COPY.edit(PASSAGES_COPY.editTask, "Read more poetry"),
        ),
      ),
    ).toBeVisible();
    // The page before a navigation stays in the document, hidden.
    await expect(
      page.getByText("1 open", { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await open(page, pages.portuguese);
    // Every list of the quest, pinned or not, is in its All lists table.
    const allPassages = page.getByRole(
      ...named("region", GRIMOIRE_OVERVIEW_COPY.allPassages.title),
    );
    const passageNames = allPassages.getByRole("rowheader").getByRole("link");
    await expect(passageNames).toHaveText([
      STARTING_TASKS_NAME,
      "Ideas",
      "Poetry",
    ]);
    await expect(
      page.getByRole(...named("region", STARTING_TASKS_NAME)),
    ).toContainText("3 open");
    await click(passageNames.filter({ hasText: "Ideas" }));
    await expect(
      page.getByText("0 open", { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await open(page, pages.notebook);
    await expect(passageNames.filter({ hasText: "Ideas" })).toHaveCount(0);
  });
});
