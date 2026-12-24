import { expect } from "@playwright/test";
import { hoursLabel } from "@/components/features/schedules/clock-time.ts";
import {
  LAST_CLOCK_MINUTE,
  MONDAY,
  TUESDAY,
} from "@/constants/features/schedules/schedules.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { named } from "../../../../shared/stable/named.ts";
import { test } from "../../shared/fixtures.ts";
import { logIn } from "../../shared/log-in-test-kit.ts";
import { check, click, fill, open } from "../../shared/stable/playwright.ts";
import { taskPassage } from "../../shared/stored-passages-test-kit.ts";

const DRAFT = "Essay draft";
const OUTLINE = "Outline the next section";
// From 8:00 PM until 11:59 PM.
const START = "20:00";
const END = "23:59";
const EIGHT_PM = 1200;
const EVENING: string = hoursLabel(EIGHT_PM, LAST_CLOCK_MINUTE);
const [mondayName]: readonly [string, string] = SCHEDULES_COPY.weekdays[MONDAY];
const [tuesdayName]: readonly [string, string] =
  SCHEDULES_COPY.weekdays[TUESDAY];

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
});
