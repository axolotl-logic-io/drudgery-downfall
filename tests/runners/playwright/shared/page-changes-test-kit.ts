import { expect, type Locator, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { fillNewGoal } from "#tests/runners/playwright/shared/new-goal-test-kit.ts";
import { quickAdd } from "#tests/runners/playwright/shared/parts/quick-add/playwright.ts";
import { timerPanel } from "#tests/runners/playwright/shared/parts/timer-panel/playwright.ts";
import { click, fill } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { TestData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate } from "@/shared/local-date.ts";
import { dayName } from "@/web/shared/utils/calendar-days.ts";
import { noonZone } from "./noon-zone-test-kit.ts";

type PageChangeName =
  | "check-off-task"
  | "uncheck-task"
  | "increment-tally"
  | "quick-add-task"
  | "start-timer"
  | "start-goal";
type PageName = "home" | "overview" | "timer" | "goals";

const GOAL = "Seed garden";
const TASK = "Order seeds";
const TALLY = "Waterings";
const NEW_GOAL = "New seed goal";
const GOAL_PATH = /\/goals\/[\da-f-]{36}$/u;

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

function yesterdaySquare(page: Page, count: number): Locator {
  const day = dayName(localDate(daysFromNow(-1), noonZone()));
  return button(page, t("home.square", { habit: TASK, day, count }));
}

function addTime(page: Page): Promise<PageChange> {
  return Promise.resolve(visible(yesterdaySquare(page, 0), yesterdaySquare(page, 1)));
}

async function undoTime(page: Page): Promise<PageChange> {
  const { target, outcome } = await addTime(page);
  await click(target);
  await outcome();
  return visible(button(page, t("passages.undo")), yesterdaySquare(page, 0));
}

async function incrementTally(page: Page): Promise<PageChange> {
  const list = page.getByRole(...named("list", t("passages.kinds.tally")));
  await click(button(list, t("tallies.incrementOne", { name: TALLY })));
  await fill(
    list.getByRole(...named("spinbutton", t("tallies.incrementBy", { tally: TALLY }))),
    "3",
  );
  return visible(
    button(list, t("tallies.add")),
    page.getByText(t("tallies.saved"), { exact: true }),
  );
}

async function addTask(page: Page): Promise<PageChange> {
  const dialog = await quickAdd.open(page);
  await quickAdd.prepare(dialog, "Buy gloves", "task");
  return visible(
    quickAdd.submitButton(dialog),
    dialog.getByText(t("quickAdd.saved", { goal: GOAL, collection: t("passages.kinds.task") }), {
      exact: true,
    }),
  );
}

async function startTimer(page: Page): Promise<PageChange> {
  const panel = await timerPanel.open(page);
  return visible(button(panel, t("timer.start")), button(panel, t("timer.startAgain")));
}

async function startGoal(page: Page): Promise<PageChange> {
  await fillNewGoal(page, NEW_GOAL);
  return {
    target: button(page, t("newGoal.start")),
    outcome: async (): Promise<void> => {
      await expect(page).toHaveURL(GOAL_PATH);
      await expect(page.getByRole(...named("heading", NEW_GOAL, { level: 1 }))).toBeVisible();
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
  "check-off-task": { page: "home", prepare: addTime },
  "uncheck-task": { page: "home", prepare: undoTime },
  "increment-tally": { page: "overview", prepare: incrementTally },
  "quick-add-task": { page: "home", prepare: addTask },
  "start-timer": { page: "timer", prepare: startTimer },
  "start-goal": { page: "goals", prepare: startGoal },
};

async function seedPageChange(
  change: PageChangeName,
  testData: TestData,
  owner: User,
): Promise<string> {
  const goal = await testData.goal(GOAL);
  const { [change]: target } = PAGE_CHANGES;
  if (change === "check-off-task" || change === "uncheck-task") {
    const task = await testData.task(goal, TASK, "daily");
    const yesterday = daysFromNow(-1);
    await getDb()
      .update(tasks)
      .set({ createdAt: yesterday, recurringSince: yesterday })
      .where(eq(tasks.id, task.id));
  } else {
    await testData.task(goal, TASK);
  }
  if (change === "increment-tally") {
    const { tallies } = await startingPassages(owner.id, goal.id);
    await pinPassage(owner.id, goal.id, tallies.id, true);
    const seeded = await writePassageContents(owner.id, goal.id, tallies.id, {
      kind: "add",
      text: TALLY,
    });
    if (seeded.kind !== "saved") {
      throw new Error("Could not seed a tally");
    }
    return `/goals/${goal.id}`;
  }
  if (target.page === "home") {
    return "/";
  }
  return `/${target.page}`;
}

export { PAGE_CHANGES, seedPageChange };
