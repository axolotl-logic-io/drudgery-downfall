import type { Locator, Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { periodName } from "@/components/features/home/calendar-days.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate } from "@/util/shared/local-date.ts";
import { quickAdd } from "../parts/quick-add/playwright.ts";
import { timerPanel } from "../parts/timer-panel/playwright.ts";
import { named } from "../stable/named.ts";
import { click, fill, measureVisibility } from "../stable/playwright.ts";
import { testDatabaseTime } from "../test-database/clock-test-kit.ts";
import type { TestData } from "../test-database/data-test-kit.ts";

// Product actions a test can seed and perform: each opens on its page,
// acts on a target, and waits for the outcome the user sees.
type ActionName =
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
const NEW_GRIMOIRE = "New seed quest";
const GRIMOIRE_PATH = /\/grimoires\/[^/?]+$/u;

interface Action {
  readonly target: Locator;
  readonly outcome: () => Promise<void>;
}

function visible(target: Locator, marker: Locator): Action {
  return {
    target,
    outcome: async (): Promise<void> => measureVisibility(marker, "visible"),
  };
}

function button(page: Page | Locator, name: string): Locator {
  return page.getByRole(...named("button", name));
}

async function taskPeriodName(): Promise<string> {
  const yesterday = localDate(await testDatabaseTime(-1), "UTC");
  return HOME_COPY.square(TASK, periodName("daily", yesterday));
}

function markTask(page: Page, name: string, isPressed: boolean): Action {
  return visible(
    page.getByRole(...named("button", name)),
    page.getByRole(...named("button", name, { pressed: isPressed })),
  );
}

async function checkOff(page: Page): Promise<Action> {
  return markTask(page, await taskPeriodName(), true);
}

async function unmark(page: Page): Promise<Action> {
  const name = await taskPeriodName();
  const check = markTask(page, name, true);
  await click(check.target);
  await check.outcome();
  return markTask(page, name, false);
}

async function incrementTally(page: Page): Promise<Action> {
  const list = page.getByRole(...named("list", TALLY_PASSAGE));
  await click(button(list, TALLIES_COPY.increment));
  await fill(
    list.getByRole(...named("spinbutton", TALLIES_COPY.incrementBy(TALLY))),
    "3",
  );
  return visible(
    button(list, TALLIES_COPY.add),
    page.getByText(TALLIES_COPY.saved, { exact: true }),
  );
}

async function addTask(page: Page): Promise<Action> {
  const dialog = await quickAdd.open(page);
  await quickAdd.prepare(dialog, "Buy gloves", "Tasks");
  return visible(
    quickAdd.submitButton(dialog),
    dialog.getByText(QUICK_ADD_COPY.savedToPassage(GRIMOIRE, "Tasks"), {
      exact: true,
    }),
  );
}

async function startTimer(page: Page): Promise<Action> {
  const panel = await timerPanel.open(page);
  return visible(
    button(panel, TIMER_COPY.start),
    button(panel, TIMER_COPY.startAgain),
  );
}

async function startGrimoire(page: Page): Promise<Action> {
  await click(button(page, NEW_GRIMOIRE_COPY.open));
  const dialog = page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title));
  await click(dialog.getByRole(...named("button", NEW_GRIMOIRE_COPY.next)));
  const details = page.getByRole(
    ...named(
      "dialog",
      NEW_GRIMOIRE_COPY.detailsTitle(NEW_GRIMOIRE_COPY.templates.starter.name),
    ),
  );
  await fill(
    details.getByRole(...named("textbox", NEW_GRIMOIRE_COPY.nameLabel)),
    NEW_GRIMOIRE,
  );
  return {
    target: button(details, NEW_GRIMOIRE_COPY.start),
    outcome: async (): Promise<void> => {
      const heading = page.getByRole(
        ...named("heading", NEW_GRIMOIRE, { level: 1 }),
      );
      await measureVisibility(heading, "visible", GRIMOIRE_PATH);
    },
  };
}

const ACTIONS: Record<
  ActionName,
  {
    readonly page: PageName;
    readonly prepare: (page: Page) => Action | Promise<Action>;
  }
> = {
  "check-off-task": { page: "home", prepare: checkOff },
  "uncheck-task": { page: "home", prepare: unmark },
  "increment-tally": { page: "overview", prepare: incrementTally },
  "quick-add-task": { page: "home", prepare: addTask },
  "start-timer": { page: "timer", prepare: startTimer },
  "start-grimoire": { page: "grimoires", prepare: startGrimoire },
};

async function seedAction(
  action: ActionName,
  testData: TestData,
  owner: Parameters<typeof savePassage>[0],
): Promise<string> {
  const quest = await testData.quest(GRIMOIRE);
  const { [action]: target } = ACTIONS;
  if (action === "check-off-task" || action === "uncheck-task") {
    const task = await testData.task(quest, TASK, "daily");
    const yesterday = await testDatabaseTime(-1);
    await getDb()
      .update(tasks)
      .set({ createdAt: yesterday, recurringSince: yesterday })
      .where(eq(tasks.id, task.id));
  } else {
    await testData.task(quest, TASK);
  }
  if (action === "increment-tally") {
    const list = await savePassage(owner, quest.id, {
      name: TALLY_PASSAGE,
      type: "tally",
    });
    if (typeof list !== "object" || !("id" in list)) {
      throw new Error("Could not seed a tally list");
    }
    const seeded = await writePassageContents(owner, quest.id, list.id, {
      kind: "add",
      text: TALLY,
    });
    if (seeded.result !== "saved") {
      throw new Error("Could not seed a tally");
    }
    // A list made after the quest's first starts unpinned, in All lists;
    // pinned, its tallies show on the Overview.
    if ((await pinPassage(owner, quest.id, list.id, true)) !== "saved") {
      throw new Error("Could not pin the tally list");
    }
    return `/grimoires/${quest.id}`;
  }
  if (target.page === "home") {
    return "/";
  }
  return `/${target.page}`;
}

export { ACTIONS, seedAction };
