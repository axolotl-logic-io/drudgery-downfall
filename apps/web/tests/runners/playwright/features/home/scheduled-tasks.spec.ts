import { expect } from "@playwright/test";
import { hoursLabel } from "@/components/features/schedules/clock-time.ts";
import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
} from "@/constants/features/schedules/schedules.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import type { ScheduleRequest } from "@/domain/features/schedules/passage-schedule.ts";
import { savePassageSchedule } from "@/server/features/schedules/schedule-writes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { named } from "../../../../shared/stable/named.ts";
import { test } from "../../shared/fixtures.ts";
import { logIn } from "../../shared/log-in-test-kit.ts";
import { click } from "../../shared/stable/playwright.ts";
import { taskPassage } from "../../shared/stored-passages-test-kit.ts";

const DRAFT = "Essay draft";
const READING = "Reading notes";
const OUTLINE = "Outline the next section";
const READ = "Read one source";
const EIGHT_PM = 1200;
const EVENING: string = hoursLabel(EIGHT_PM, LAST_CLOCK_MINUTE);
const ALL_DAY: ScheduleRequest = {
  days: [...EVERY_DAY],
  startMinute: 0,
  endMinute: LAST_CLOCK_MINUTE,
  color: 0,
};

test.describe("today's scheduled tasks on Home", () => {
  test("one checked off there is checked off in its passage", async ({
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
