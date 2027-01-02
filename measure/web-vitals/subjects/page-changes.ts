import { expect, type Locator, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { named } from "#measure/web-vitals/browser/named.ts";
import { fillNewGoal } from "#measure/web-vitals/browser/new-goal.ts";
import { noonZone } from "#measure/web-vitals/browser/noon-zone.ts";
import { click } from "#measure/web-vitals/browser/page-actions.ts";
import { quickAdd } from "#measure/web-vitals/browser/quick-add.ts";
import { timerPanel } from "#measure/web-vitals/browser/timer-panel.ts";
import { daysFromNow } from "#measure/web-vitals/data/days-from-now.ts";
import type { AccountData } from "#samples/account-data.ts";
import { t } from "#samples/site-text.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate } from "@/shared/local-date.ts";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

type PageChangeName =
  "check-off-task" | "uncheck-task" | "quick-add-task" | "start-timer" | "start-goal";
type PageName = "home" | "timer" | "goals";

const GOAL = "Seed garden";
const TASK = "Order seeds";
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
  return button(page, t("goalHistory.square", { habit: TASK, day, count }));
}

async function addTime(page: Page): Promise<PageChange> {
  await click(yesterdaySquare(page, 0));
  return visible(
    page.getByRole(...named("menuitem", t("goalHistory.addTime"))),
    yesterdaySquare(page, 1),
  );
}

async function takeTime(page: Page): Promise<PageChange> {
  const { target, outcome } = await addTime(page);
  await click(target);
  await outcome();
  await click(yesterdaySquare(page, 1));
  return visible(
    page.getByRole(...named("menuitem", t("goalHistory.takeTime"))),
    yesterdaySquare(page, 0),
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
  "uncheck-task": { page: "home", prepare: takeTime },
  "quick-add-task": { page: "home", prepare: addTask },
  "start-timer": { page: "timer", prepare: startTimer },
  "start-goal": { page: "goals", prepare: startGoal },
};

async function seedPageChange(change: PageChangeName, accountData: AccountData): Promise<string> {
  const goal = await accountData.goal(GOAL);
  const { [change]: target } = PAGE_CHANGES;
  if (change === "check-off-task" || change === "uncheck-task") {
    const task = await accountData.task(goal, TASK, "daily");
    const yesterday = daysFromNow(-1);
    await getDb()
      .update(tasks)
      .set({ createdAt: yesterday, recurringSince: yesterday })
      .where(eq(tasks.id, task.id));
  } else {
    await accountData.task(goal, TASK);
  }
  if (target.page === "home") {
    return "/";
  }
  return `/${target.page}`;
}

export { PAGE_CHANGES, seedPageChange };
