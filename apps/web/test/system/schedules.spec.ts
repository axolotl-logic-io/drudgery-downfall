import { expect } from "@playwright/test";
import { hoursLabel } from "@/components/features/schedules/clock-time.ts";
import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
  MONDAY,
  TUESDAY,
} from "@/constants/features/schedules/schedules.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { ScheduleRequest } from "@/domain/features/schedules/passage-schedule.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { savePassageSchedule } from "@/server/features/schedules/schedule-writes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { check, click, fill, open } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import { savedPassage } from "../support/test-database/data-test-kit.ts";

const DRAFT = "Essay draft";
const READING = "Reading notes";
const OUTLINE = "Outline the next section";
const READ = "Read one source";
// From 8:00 PM until 11:59 PM.
const START = "20:00";
const END = "23:59";
const EIGHT_PM = 1200;
const EVENING: string = hoursLabel(EIGHT_PM, LAST_CLOCK_MINUTE);
const ALL_DAY: ScheduleRequest = {
  days: [...EVERY_DAY],
  startMinute: 0,
  endMinute: LAST_CLOCK_MINUTE,
  color: 0,
};
const [mondayName]: readonly [string, string] = SCHEDULES_COPY.weekdays[MONDAY];
const [tuesdayName]: readonly [string, string] =
  SCHEDULES_COPY.weekdays[TUESDAY];

async function taskPassage(
  user: User,
  grimoireId: GrimoireId,
  name: string,
  task: string,
): Promise<Passage> {
  const passage = await savedPassage(user.id, grimoireId, {
    name,
    type: "task",
  });
  const added = await writePassageContents(user.id, grimoireId, passage.id, {
    kind: "add",
    text: task,
  });
  requireTestCondition(added.kind === "saved", "The task was added");
  return passage;
}

test.describe("schedules", () => {
  test("a passage's settings add, change and remove a schedule", async ({
    account,
    page,
    testData,
  }) => {
    const desk = await testData.grimoire("Writing desk");
    const draft = await taskPassage(account, desk.id, DRAFT, OUTLINE);
    await logIn(page, account);
    await open(page, grimoirePath(desk.id, draft.id));
    await click(page.getByRole(...named("button", PASSAGES_COPY.settings)));
    const settings = page.getByRole(...named("dialog", PASSAGES_COPY.settings));
    await expect(settings.getByText(SCHEDULES_COPY.none)).toBeVisible();

    await click(settings.getByRole(...named("button", SCHEDULES_COPY.add)));
    const add = settings.getByRole(...named("form", SCHEDULES_COPY.addForm));
    await fill(add.getByLabel(SCHEDULES_COPY.start), START);
    await fill(add.getByLabel(SCHEDULES_COPY.end), END);
    await check(add.getByRole(...named("checkbox", mondayName)));
    await click(add.getByRole(...named("button", SCHEDULES_COPY.add)));

    await expect(add).toHaveCount(0);
    const monday = SCHEDULES_COPY.when(
      EVENING,
      SCHEDULES_COPY.dayList([MONDAY]),
    );
    await click(
      settings.getByRole(...named("button", SCHEDULES_COPY.edit(monday))),
    );
    const edit = settings.getByRole(...named("form", SCHEDULES_COPY.editForm));
    await expect(edit.getByLabel(SCHEDULES_COPY.start)).toHaveValue(START);
    await expect(edit.getByLabel(SCHEDULES_COPY.end)).toHaveValue(END);
    await expect(
      edit.getByRole(...named("checkbox", mondayName)),
    ).toBeChecked();
    await check(edit.getByRole(...named("checkbox", tuesdayName)));
    await click(edit.getByRole(...named("button", SCHEDULES_COPY.save)));

    await expect(edit).toHaveCount(0);
    const both = SCHEDULES_COPY.when(
      EVENING,
      SCHEDULES_COPY.dayList([MONDAY, TUESDAY]),
    );
    await click(
      settings.getByRole(...named("button", SCHEDULES_COPY.remove(both))),
    );
    await expect(settings.getByText(SCHEDULES_COPY.none)).toBeVisible();
  });

  test("during its schedule, a passage is named in the header and colors the trail band", async ({
    account,
    page,
    testData,
  }) => {
    // Keep the server's current time in the first half of the account's day.
    const hoursPerHalfDay = 12;
    const offset =
      Math.floor(new Date().getUTCHours() / hoursPerHalfDay) * hoursPerHalfDay;
    const timeZone = `Etc/GMT+${String(offset)}`;
    requireTestCondition(
      (await saveTimeZone(account.id, timeZone)) === "saved",
      "The account time zone was saved",
    );
    const desk = await testData.grimoire("Writing desk");
    const draft = await taskPassage(account, desk.id, DRAFT, OUTLINE);
    await savePassageSchedule(
      account.id,
      { grimoireId: desk.id, passageId: draft.id },
      ALL_DAY,
    );
    await logIn(page, account);
    const header = page.getByRole("banner");
    const trail = header.getByRole(...named("region", SITE_COPY.breadcrumbs));
    await open(page, `/grimoires/${desk.id}`);
    await expect(header).toHaveAttribute("data-schedule-color", "0");
    await expect(header.getByText(DRAFT)).toBeVisible();
    const activeColor = await trail.evaluate(
      (element): string => getComputedStyle(element).backgroundColor,
    );
    const defaultColor = await trail.evaluate((): string => {
      const control = document.createElement("span");
      control.style.backgroundColor = "var(--trail-surface)";
      document.body.append(control);
      const color = getComputedStyle(control).backgroundColor;
      control.remove();
      return color;
    });
    expect(activeColor).not.toBe(defaultColor);
    await open(page, "/grimoires");
    await expect(header).toHaveAttribute("data-schedule-color", "0");
    await expect(trail).toHaveCSS("background-color", activeColor);
  });

  test("a scheduled task checked off on Home is checked off in its passage", async ({
    account,
    page,
    testData,
  }) => {
    const desk = await testData.grimoire("Writing desk");
    const draft = await taskPassage(account, desk.id, DRAFT, OUTLINE);
    const reading = await taskPassage(account, desk.id, READING, READ);
    await savePassageSchedule(
      account.id,
      { grimoireId: desk.id, passageId: draft.id },
      ALL_DAY,
    );
    await savePassageSchedule(
      account.id,
      { grimoireId: desk.id, passageId: reading.id },
      { ...ALL_DAY, startMinute: EIGHT_PM, color: 1 },
    );

    await logIn(page, account);
    const today = page.getByRole(
      ...named("region", HOME_COPY.widgets.activities.name),
    );
    const evening = today.getByRole("listitem").filter({ hasText: READING });
    await expect(evening.getByText(EVENING)).toBeVisible();
    const scheduledTasks = 2;
    await expect(today.getByRole("checkbox")).toHaveCount(scheduledTasks);
    await click(
      today.getByRole(...named("checkbox", HOME_COPY.checkScheduledTask(READ))),
    );
    await expect(
      today.getByRole(
        ...named("checkbox", HOME_COPY.uncheckScheduledTask(READ)),
      ),
    ).toBeChecked();
    await expect(
      today.getByText(HOME_COPY.checkedOffCount(1, scheduledTasks)),
    ).toBeVisible();

    await click(today.getByRole(...named("link", READING)));
    await expect(page).toHaveURL(grimoirePath(desk.id, reading.id));
    const sourceTask = page.getByRole("listitem").filter({ hasText: READ });
    await expect(sourceTask.getByRole("checkbox")).toBeChecked();
  });
});
