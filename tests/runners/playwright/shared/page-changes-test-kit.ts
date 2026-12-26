import { expect, type Locator, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { quickAdd } from "#tests/runners/playwright/shared/parts/quick-add/playwright.ts";
import { timerPanel } from "#tests/runners/playwright/shared/parts/timer-panel/playwright.ts";
import {
  click,
  fill,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { STARTING_PASSAGE } from "#tests/shared/create-grimoire-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { TestData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { periodName } from "@/client/features/streaks/period-name.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate } from "@/shared/local-date.ts";
import { noonZone } from "./noon-zone-test-kit.ts";
import { pinnedPassage } from "./stored-passages-test-kit.ts";

type PageChangeName =
  | "check-off-task"
  | "uncheck-task"
  | "increment-tally"
  | "quick-add-task"
  | "start-timer"
  | "start-grimoire";
type PageName = "home" | "overview" | "timer" | "grimoires";

const GRIMOIRE = "Seed garden";
const TASK = "Order seeds";
const TALLY = "Waterings";
const TALLY_PASSAGE = "Tallies";
const NEW_GRIMOIRE = "New seed grimoire";
const GRIMOIRE_PATH = /\/grimoires\/[^/?]+$/u;

interface PageChange {
  readonly target: Locator;
  readonly outcome: () => Promise<void>;
}

function visible(target: Locator, marker: Locator): PageChange {
  return {
    target,
    outcome: async (): Promise<void> => expect(marker).toBeVisible(),
  };
}

function button(page: Page | Locator, name: string): Locator {
  return page.getByRole(...named("button", name));
}

function taskPeriodName(): string {
  const yesterday = localDate(daysFromNow(-1), noonZone());
  return t("home.square", {
    task: TASK,
    period: periodName(t, "daily", yesterday),
  });
}

function markTask(page: Page, name: string, isPressed: boolean): PageChange {
  return visible(
    page.getByRole(...named("button", name)),
    page.getByRole(...named("button", name, { pressed: isPressed })),
  );
}

function mark(page: Page): Promise<PageChange> {
  return Promise.resolve(markTask(page, taskPeriodName(), true));
}

async function unmark(page: Page): Promise<PageChange> {
  const name = taskPeriodName();
  const check = markTask(page, name, true);
  await click(check.target);
  await check.outcome();
  return markTask(page, name, false);
}

async function incrementTally(page: Page): Promise<PageChange> {
  const list = page.getByRole(...named("list", TALLY_PASSAGE));
  await click(button(list, t("tallies.incrementOne", { name: TALLY })));
  await fill(
    list.getByRole(
      ...named("spinbutton", t("tallies.incrementBy", { tally: TALLY })),
    ),
    "3",
  );
  return visible(
    button(list, t("tallies.add")),
    page.getByText(t("tallies.saved"), { exact: true }),
  );
}

async function addTask(page: Page): Promise<PageChange> {
  const dialog = await quickAdd.open(page);
  await quickAdd.prepare(dialog, "Buy gloves", STARTING_PASSAGE);
  return visible(
    quickAdd.submitButton(dialog),
    dialog.getByText(
      t("quickAdd.savedToPassage", {
        grimoire: GRIMOIRE,
        passage: STARTING_PASSAGE,
      }),
      {
        exact: true,
      },
    ),
  );
}

async function startTimer(page: Page): Promise<PageChange> {
  const panel = await timerPanel.open(page);
  return visible(
    button(panel, t("timer.start")),
    button(panel, t("timer.startAgain")),
  );
}

async function startGrimoire(page: Page): Promise<PageChange> {
  await click(button(page, t("newGrimoire.open")));
  const dialog = page.getByRole(...named("dialog", t("newGrimoire.title")));
  await fill(
    dialog.getByRole(...named("textbox", t("newGrimoire.nameLabel"))),
    NEW_GRIMOIRE,
  );
  return {
    target: button(dialog, t("newGrimoire.start")),
    outcome: async (): Promise<void> => {
      await expect(page).toHaveURL(GRIMOIRE_PATH);
      await expect(
        page.getByRole(...named("heading", NEW_GRIMOIRE, { level: 1 })),
      ).toBeVisible();
    },
  };
}

const PAGE_CHANGES: Record<
  PageChangeName,
  {
    readonly page: PageName;
    readonly prepare: (page: Page) => PageChange | Promise<PageChange>;
  }
> = {
  "check-off-task": { page: "home", prepare: mark },
  "uncheck-task": { page: "home", prepare: unmark },
  "increment-tally": { page: "overview", prepare: incrementTally },
  "quick-add-task": { page: "home", prepare: addTask },
  "start-timer": { page: "timer", prepare: startTimer },
  "start-grimoire": { page: "grimoires", prepare: startGrimoire },
};

async function seedPageChange(
  change: PageChangeName,
  testData: TestData,
  owner: User,
): Promise<string> {
  const grimoire = await testData.grimoire(GRIMOIRE);
  const { [change]: target } = PAGE_CHANGES;
  if (change === "check-off-task" || change === "uncheck-task") {
    const task = await testData.task(grimoire, TASK, "daily");
    const yesterday = daysFromNow(-1);
    await getDb()
      .update(tasks)
      .set({ createdAt: yesterday, recurringSince: yesterday })
      .where(eq(tasks.id, task.id));
  } else {
    await testData.task(grimoire, TASK);
  }
  if (change === "increment-tally") {
    const passage = await pinnedPassage(owner, grimoire.id, {
      name: TALLY_PASSAGE,
      type: "tally",
    });
    const seeded = await writePassageContents(
      owner.id,
      grimoire.id,
      passage.id,
      { kind: "add", text: TALLY },
    );
    if (seeded.kind !== "saved") {
      throw new Error("Could not seed a tally");
    }
    return `/grimoires/${grimoire.id}`;
  }
  if (target.page === "home") {
    return "/";
  }
  return `/${target.page}`;
}

export { PAGE_CHANGES, seedPageChange };
