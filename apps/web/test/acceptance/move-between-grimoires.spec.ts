// The scenarios in issue #1529, through the built site.
import { expect, type Locator } from "@playwright/test";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import { writePassageContents } from "@/server/writes/passages/spell-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import { STARTING_TASKS_NAME } from "@/shared/domain/passages/passage.ts";
import { EDITABLE_LIST_COPY } from "@/shared/presentation/copy/editable-list.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { test as base } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill, open, select } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { ownLife } from "./life-test-kit.ts";

const PHRASEBOOK = "Buy a Portuguese phrasebook";
const ALL_PASSAGES = new RegExp(
  `^${GRIMOIRE_OVERVIEW_COPY.allPassages.title}\\b`,
  "u",
);

interface Pages {
  readonly life: string;
  readonly lifeId: string;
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
    await ensureLife(account.id);
    const life = await ownLife(account.id);
    const portuguese = await testData.quest("Learn Portuguese");
    const [tasks, ideas, dates] = await readPassages(account.id, life.id);
    const [portugueseTasks] = await readPassages(account.id, portuguese.id);
    requireTestCondition(
      tasks !== undefined &&
        ideas !== undefined &&
        dates !== undefined &&
        portugueseTasks !== undefined,
      "The starting lists are present",
    );
    await ["First task", "Second task", "Third task", PHRASEBOOK].reduce(
      async (previous, text) => {
        await previous;
        await writePassageContents(account.id, life.id, tasks.id, {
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
    await writePassageContents(account.id, life.id, ideas.id, {
      kind: "add",
      text: "Read more poetry",
    });

    await use({
      life: `/grimoires/${life.id}`,
      lifeId: life.id,
      ideasId: ideas.id,
      tasks: `/grimoires/${life.id}?section=${tasks.id}`,
      ideas: `/grimoires/${life.id}?section=${ideas.id}`,
      portuguese: `/grimoires/${portuguese.id}`,
      portugueseTasks: `/grimoires/${portuguese.id}?section=${portugueseTasks.id}`,
    });
  },
});

// The row of the list named name in a quest Overview's All lists table.
function passageRow(allPassages: Locator, name: string): Locator {
  return allPassages
    .getByRole("row")
    .filter({ has: allPassages.page().getByRole(...named("link", name)) });
}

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
        "Ideas and its 1 spell will leave Life for Learn Portuguese.",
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
          EDITABLE_LIST_COPY.edit(
            PASSAGES_COPY.editSpell("plain"),
            "Read more poetry",
          ),
        ),
      ),
    ).toBeVisible();
    await open(page, pages.portuguese);
    // Every list of the quest, pinned or not, is in its All lists table.
    const allPassages = page.getByRole(...named("region", ALL_PASSAGES));
    const passageNames = allPassages.getByRole("rowheader").getByRole("link");
    await expect(passageNames).toHaveText([
      STARTING_TASKS_NAME,
      "Ideas",
      "Poetry",
    ]);
    await expect(passageRow(allPassages, STARTING_TASKS_NAME)).toContainText(
      "3 open",
    );
    await expect(passageRow(allPassages, "Ideas")).toContainText("0 spells");
    await expect(passageRow(allPassages, "Poetry")).toContainText("1 spell");
    await open(page, pages.life);
    await expect(passageNames.filter({ hasText: "Ideas" })).toHaveCount(0);
  });
});
