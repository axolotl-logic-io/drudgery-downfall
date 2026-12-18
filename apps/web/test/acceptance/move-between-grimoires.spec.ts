// The scenarios in issue #1529, through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import type { User } from "@/server/writes/accounts/users-store.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import { STARTING_TASKS_NAME } from "@/shared/domain/passages/passage.ts";
import { readPassages } from "@/server/writes/passages/passage-store.ts";
import { writePassageContents } from "@/server/writes/passages/spell-store.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { EDITABLE_LIST_COPY } from "@/shared/presentation/copy/editable-list.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { grimoirePanel } from "../support/parts/grimoire-panel/playwright.ts";
import { test as base } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import {
  click,
  fill,
  open,
  press,
  select,
} from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { ownLife } from "./life-test-kit.ts";

const PHRASEBOOK = "Buy a Portuguese phrasebook";
const PHRASEBOOK_NUMBER = 4;
const MOVE = PASSAGES_COPY.move("task");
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

function task(page: Page): Locator {
  return page.getByRole("listitem").filter({ hasText: PHRASEBOOK });
}

// The row of the list named name in a quest Overview's All lists table.
function passageRow(allPassages: Locator, name: string): Locator {
  return allPassages
    .getByRole("row")
    .filter({ has: allPassages.page().getByRole(...named("link", name)) });
}

async function openMenu(page: Page): Promise<Locator> {
  await click(
    task(page).getByRole(...named("button", PASSAGES_COPY.actions("task"))),
  );
  return page.getByRole("menu");
}

async function chooseMove(page: Page): Promise<Locator> {
  const menu = await openMenu(page);
  await click(menu.getByRole(...named("menuitem", MOVE.menu)));
  return page.getByRole(...named("dialog", MOVE.title));
}

async function moveAcross(page: Page): Promise<void> {
  const dialog = await chooseMove(page);
  await select(
    dialog.getByRole(...named("combobox", PASSAGES_COPY.fields.quest)),
    {
      label: "Learn Portuguese",
    },
  );
  await expect(
    dialog.getByText(
      PASSAGES_COPY.newTaskNumber("Learn Portuguese", PHRASEBOOK_NUMBER),
      { exact: true },
    ),
  ).toBeVisible();
  await click(dialog.getByRole(...named("button", MOVE.title)));
  await expect(dialog).toBeHidden();
  await expect(task(page)).toHaveCount(0);
}

test.describe("use_case_grimoire_passages", () => {
  test("every list item menu starts with Edit", async ({
    account,
    page,
    pages,
  }) => {
    await logIn(page, account, pages.tasks);
    const menu = await openMenu(page);
    await expect(menu.getByRole("menuitem")).toHaveText([
      PASSAGES_COPY.editSpell("task"),
      PASSAGES_COPY.split("task").title,
      MOVE.menu,
      PASSAGES_COPY.removeSpell("task"),
    ]);
    await expect(menu.getByRole(...named("menuitem", MOVE.menu))).toBeVisible();
    await expect(menu.getByText("Move to", { exact: false })).toHaveCount(0);
  });

  test("edit opens the task dialog", async ({ account, page, pages }) => {
    await logIn(page, account, pages.tasks);
    const menu = await openMenu(page);
    await click(
      menu.getByRole(...named("menuitem", PASSAGES_COPY.editSpell("task"))),
    );
    const editor = page
      .getByRole(...named("dialog", PASSAGES_COPY.editSpell("task")))
      .getByRole("textbox");
    await expect(editor).toHaveValue(PHRASEBOOK);
    await expect(editor).toBeFocused();
  });

  test("the Move dialog starts on this quest", async ({
    account,
    page,
    pages,
  }) => {
    await logIn(page, account, pages.tasks);
    const dialog = await chooseMove(page);
    await expect(
      dialog.getByRole(...named("combobox", PASSAGES_COPY.fields.quest)),
    ).toHaveValue(PASSAGES_COPY.thisGrimoire("Life"));
    const passages = dialog.getByRole(
      ...named("combobox", PASSAGES_COPY.fields.list),
    );
    await expect(passages).toHaveValue("Ideas");
    await click(passages);
    await expect(
      dialog.getByRole(...named("option", PASSAGES_COPY.kinds.task)),
    ).toHaveCount(0);
  });

  test("moving within the quest", async ({ account, page, pages }) => {
    await logIn(page, account, pages.tasks);
    const dialog = await chooseMove(page);
    await click(dialog.getByRole(...named("button", MOVE.title)));
    await expect(dialog).toBeHidden();
    await expect(task(page)).toHaveCount(0);
    await open(page, pages.ideas);
    const ideas = page.getByRole(...named("list", "Ideas"));
    await expect(ideas.getByRole("listitem")).toHaveText(
      ["Read more poetry", PHRASEBOOK].map(containing),
    );
  });

  test("canceling with the button or Escape leaves the list item in place", async ({
    account,
    page,
    pages,
  }) => {
    await logIn(page, account, pages.tasks);
    const dialog = await chooseMove(page);
    await click(dialog.getByRole(...named("button", PASSAGES_COPY.cancel)));
    await expect(task(page)).toBeVisible();

    await chooseMove(page);
    await press(page, "Escape");
    await expect(dialog).toBeHidden();
    await expect(task(page)).toBeVisible();
    await open(page, pages.ideas);
    await expect(task(page)).toHaveCount(0);
  });

  test("moving to another quest", async ({ account, page, pages }) => {
    await logIn(page, account, pages.tasks);
    await moveAcross(page);
    const sourceForm = page.getByRole(
      ...named("form", PASSAGE_PAGE_COPY.searchIn("task", STARTING_TASKS_NAME)),
    );
    await expect(
      page.getByRole(...named("button", SITE_COPY.closeNotification)),
    ).toHaveCount(0);
    await expect(
      page.getByRole(...named("button", PASSAGES_COPY.undo)),
    ).toHaveCount(0);
    await expect(sourceForm.getByRole("link")).toHaveCount(0);
    await open(page, pages.portugueseTasks);
    const tasks = page.getByRole(...named("list", PASSAGES_COPY.kinds.task));
    await expect(tasks.getByRole("listitem")).toHaveText(
      [
        "Review flashcards",
        "Listen to the podcast",
        "Chapter 3 exercises",
        PHRASEBOOK,
      ].map(containing),
    );
    const menu = await openMenu(page);
    await expect(
      menu.getByText(PASSAGES_COPY.taskNumber(PHRASEBOOK_NUMBER), {
        exact: true,
      }),
    ).toBeVisible();
  });

  test("a recurring task keeps its repeat in another quest", async ({
    account,
    page,
    pages,
  }) => {
    await logIn(page, account, pages.tasks);
    const menu = await openMenu(page);
    const title = PASSAGES_COPY.editSpell("task");
    await click(menu.getByRole(...named("menuitem", title)));
    const dialog = page.getByRole(...named("dialog", title));
    await click(dialog.getByRole(...named("button", "Repeat: One-off")));
    await click(page.getByRole(...named("menuitemradio", "Repeat weekly")));
    await click(dialog.getByRole(...named("button", PASSAGES_COPY.saveEdit)));
    await expect(dialog).toBeHidden();
    await expect(
      task(page).getByRole(...named("img", CADENCE_COPY.repeats("weekly"))),
    ).toBeVisible();
    await click(
      task(page).getByRole(...named("checkbox", PASSAGES_COPY.checkOff)),
    );
    const checked = task(page).getByRole("checkbox", { checked: true });
    await expect(checked).toBeVisible();
    await moveAcross(page);
    await open(page, pages.portugueseTasks);
    await expect(checked).toBeVisible();
    await expect(
      task(page).getByRole(...named("img", CADENCE_COPY.repeats("weekly"))),
    ).toBeVisible();
  });

  test("the breadcrumbs name the list", async ({ account, page, pages }) => {
    await logIn(page, account, pages.tasks);
    const breadcrumbs = page.getByRole(
      ...named("navigation", SITE_COPY.breadcrumbs),
    );
    await expect(breadcrumbs.getByRole("link")).toHaveText([
      HOME_COPY.heading,
      LIBRARY_COPY.name,
      "Life",
    ]);
    await expect(
      breadcrumbs.getByRole(...named("link", "Life")),
    ).toHaveAttribute("href", pages.life);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      PASSAGES_COPY.kinds.task,
    );
  });
});

test.describe("use_case_passage_kinds", () => {
  test("moving into a Dates list asks for the day", async ({
    account,
    page,
    pages,
  }) => {
    await logIn(page, account, pages.tasks);
    const dialog = await chooseMove(page);
    await select(
      dialog.getByRole(...named("combobox", PASSAGES_COPY.fields.list)),
      {
        label: "Prophecies",
      },
    );
    await click(dialog.getByRole(...named("button", MOVE.title)));
    const day = page.getByRole(
      ...named("dialog", PASSAGES_COPY.chooseMoveDay(PASSAGES_COPY.kinds.date)),
    );
    await expect(day).toBeVisible();
    await click(day.getByRole(...named("button", DATES_COPY.dialog.cancel)));
    await expect(task(page)).toBeVisible();
  });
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

test.describe("use_case_grimoire_panel", () => {
  test("the quest panel has no header", async ({ account, page, pages }) => {
    await logIn(page, account, pages.life);
    await grimoirePanel.open(page);
    const panel = page.getByRole(
      ...named("dialog", GRIMOIRE_OVERVIEW_COPY.panel.label),
    );
    await expect(panel).toBeVisible();
    await expect(panel.getByRole(...named("heading", "Life"))).toHaveCount(0);
    await expect(
      panel.getByRole(...named("button", TIMER_COPY.start)),
    ).toBeVisible();
  });
});
