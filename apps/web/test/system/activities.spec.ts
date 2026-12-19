import { expect } from "@playwright/test";
import { saveTimeZone } from "@/server/writes/accounts/users-store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import { writePassageContents } from "@/server/writes/passages/spell-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
  MONDAY,
  TUESDAY,
} from "@/shared/domain/activities/activity-hours.ts";
import type { ActivityRequest } from "@/shared/domain/activities/activity-plan.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { hoursLabel } from "@/shared/presentation/dates/clock-times.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { newPassageKindName } from "../support/parts/new-list/names.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import { check, click, fill, open } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";

const NEW_PASSAGE: typeof GRIMOIRE_OVERVIEW_COPY.newPassage =
  GRIMOIRE_OVERVIEW_COPY.newPassage;
const WEEK = "Week";
const WRITING = "Writing block";
const RELAXATION = "Relaxation";
const DRAFT = "Essay draft";
const READING = "Reading notes";
const OUTLINE = "Outline the next section";
const REVISE = "Revise the introduction";
const READ = "Read one source";
// Relaxation from 8:00 PM until 11:59 PM.
const START = "20:00";
const END = "23:59";
const EIGHT_PM = 1200;
const EVENING: string = hoursLabel(EIGHT_PM, LAST_CLOCK_MINUTE);
const ALL_DAY = {
  startMinute: 0,
  endMinute: LAST_CLOCK_MINUTE,
} as const;
const [mondayName]: readonly [string, string] =
  ACTIVITIES_COPY.weekdays[MONDAY];
const [tuesdayName]: readonly [string, string] =
  ACTIVITIES_COPY.weekdays[TUESDAY];

// A Schedule passage "Week" with the activities, added in turn.
async function scheduleIn(
  user: User,
  questId: GrimoireId,
  activities: readonly (readonly [string, ActivityRequest])[],
): Promise<void> {
  const week = await savePassage(user.id, questId, {
    name: WEEK,
    type: "schedule",
  });
  requireTestCondition(
    typeof week === "object" && "id" in week,
    "The Schedule passage was created",
  );
  await activities.reduce(async (previous, [text, activity]) => {
    await previous;
    const added = await writePassageContents(user.id, questId, week.id, {
      kind: "add",
      text,
      activity,
    });
    requireTestCondition(added.result === "saved", "The activity was added");
  }, Promise.resolve());
}

async function workIn(
  user: User,
  questId: GrimoireId,
): Promise<{
  readonly draft: Passage;
  readonly reading: Passage;
}> {
  const draft = await savePassage(user.id, questId, {
    name: DRAFT,
    type: "task",
  });
  const reading = await savePassage(user.id, questId, {
    name: READING,
    type: "task",
  });
  requireTestCondition(
    typeof draft === "object" && "id" in draft,
    "The draft task passage was created",
  );
  requireTestCondition(
    typeof reading === "object" && "id" in reading,
    "The reading task passage was created",
  );
  const outline = await writePassageContents(user.id, questId, draft.id, {
    kind: "add",
    text: OUTLINE,
  });
  const read = await writePassageContents(user.id, questId, reading.id, {
    kind: "add",
    text: READ,
  });
  requireTestCondition(
    outline.result === "saved",
    "The outline task was added",
  );
  requireTestCondition(read.result === "saved", "The reading task was added");
  return { draft, reading };
}

test.describe("activities", () => {
  test("use_case_schedule_activity", async ({ account, page, testData }) => {
    const desk = await testData.quest("Writing desk");
    await workIn(account, desk.id);
    await logIn(page, account);
    await open(page, `/grimoires/${desk.id}`);
    await click(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage),
      ),
    );
    const kinds = page.getByRole(...named("dialog", NEW_PASSAGE.title));
    await check(
      kinds.getByRole(...named("radio", newPassageKindName("schedule"))),
    );
    await click(kinds.getByRole(...named("button", NEW_PASSAGE.next)));
    const details = page.getByRole(
      ...named("dialog", NEW_PASSAGE.titleOf("schedule")),
    );
    await fill(
      details.getByRole(...named("textbox", PASSAGES_COPY.fields.name)),
      WEEK,
    );
    await click(details.getByRole(...named("button", NEW_PASSAGE.create)));
    await click(page.getByRole(...named("link", WEEK)));
    await expect(
      page.getByRole(...named("heading", WEEK, { level: 1 })),
    ).toBeVisible();

    await fill(
      page.getByRole(
        ...named("searchbox", PASSAGE_PAGE_COPY.searchIn("schedule", WEEK)),
      ),
      WRITING,
    );
    await click(page.getByRole(...named("button", PASSAGE_PAGE_COPY.add)));
    const add = page.getByRole(
      ...named("dialog", ACTIVITIES_COPY.addTitle(WEEK)),
    );
    await expect(
      add.getByRole(...named("textbox", ACTIVITIES_COPY.name)),
    ).toHaveValue(WRITING);
    await fill(add.getByLabel(ACTIVITIES_COPY.start), START);
    await fill(add.getByLabel(ACTIVITIES_COPY.end), END);
    await check(add.getByRole(...named("checkbox", mondayName)));
    await check(add.getByRole(...named("checkbox", DRAFT)));
    await check(add.getByRole(...named("checkbox", READING)));
    await expect(add.getByRole(...named("checkbox", READ))).toHaveCount(0);
    await click(add.getByRole(...named("button", ACTIVITIES_COPY.add)));

    await expect(add).toHaveCount(0);
    const activity = page.getByRole("listitem").filter({ hasText: WRITING });
    await expect(activity).toContainText(
      ACTIVITIES_COPY.when(EVENING, ACTIVITIES_COPY.dayList([MONDAY])),
    );

    await click(
      activity.getByRole(
        ...named("button", containing(PASSAGES_COPY.editSpell("schedule"))),
      ),
    );
    const edit = page.getByRole(...named("dialog", ACTIVITIES_COPY.editTitle));
    await expect(edit.getByLabel(ACTIVITIES_COPY.start)).toHaveValue(START);
    await expect(edit.getByLabel(ACTIVITIES_COPY.end)).toHaveValue(END);
    await expect(
      edit.getByRole(...named("checkbox", mondayName)),
    ).toBeChecked();
    await expect(edit.getByRole(...named("checkbox", DRAFT))).toBeChecked();
    await expect(edit.getByRole(...named("checkbox", READING))).toBeChecked();
    await check(edit.getByRole(...named("checkbox", tuesdayName)));
    await click(edit.getByRole(...named("button", ACTIVITIES_COPY.save)));

    await expect(edit).toHaveCount(0);
    await expect(activity).toContainText(
      ACTIVITIES_COPY.when(EVENING, ACTIVITIES_COPY.dayList([MONDAY, TUESDAY])),
    );
  });

  test("use_case_activity_header_color", async ({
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
      await saveTimeZone(account.id, timeZone),
      "The account time zone was saved",
    );
    const desk = await testData.quest("Writing desk");
    const { draft } = await workIn(account, desk.id);
    const activity = {
      days: [...EVERY_DAY],
      passageIds: [draft.id],
    };
    await scheduleIn(account, desk.id, [
      [WRITING, { ...activity, ...ALL_DAY }],
    ]);
    await logIn(page, account);
    const header = page.getByRole("banner");
    const trail = header.getByRole(...named("region", SITE_COPY.breadcrumbs));
    await open(page, `/grimoires/${desk.id}`);
    await expect(header).toHaveAttribute("data-activity-color", "0");
    await expect(header.getByText(WRITING)).toBeVisible();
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
    await open(page, "/library");
    await expect(header).toHaveAttribute("data-activity-color", "0");
    await expect(trail).toHaveCSS("background-color", activeColor);
  });

  test("use_case_check_off_activity_tasks", async ({
    account,
    page,
    testData,
  }) => {
    const desk = await testData.quest("Writing desk");
    const { draft, reading } = await workIn(account, desk.id);
    await scheduleIn(account, desk.id, [
      [
        WRITING,
        {
          ...ALL_DAY,
          days: [...EVERY_DAY],
          passageIds: [draft.id, reading.id],
        },
      ],
      [
        RELAXATION,
        {
          startMinute: EIGHT_PM,
          endMinute: LAST_CLOCK_MINUTE,
          days: [...EVERY_DAY],
          passageIds: [reading.id],
        },
      ],
    ]);
    const added = await writePassageContents(account.id, desk.id, draft.id, {
      kind: "add",
      text: REVISE,
    });
    requireTestCondition(
      added.result === "saved",
      "The task was added to the already linked passage",
    );

    await logIn(page, account);
    const today = page.getByRole(
      ...named("region", HOME_COPY.activitiesHeading),
    );
    const relaxation = today
      .getByRole("listitem")
      .filter({ hasText: RELAXATION });
    await expect(relaxation.getByText(EVENING)).toBeVisible();
    await expect(relaxation.getByRole("checkbox")).toHaveCount(0);
    const distinctTasks = 3;
    await expect(today.getByRole("checkbox")).toHaveCount(distinctTasks);
    await expect(
      today.getByRole(
        ...named("checkbox", HOME_COPY.checkActivityTask(REVISE)),
      ),
    ).toBeVisible();
    await click(
      today.getByRole(...named("checkbox", HOME_COPY.checkActivityTask(READ))),
    );
    await expect(
      today.getByRole(
        ...named("checkbox", HOME_COPY.uncheckActivityTask(READ)),
      ),
    ).toBeChecked();
    await expect(
      today.getByText(HOME_COPY.checkedOffCount(1, distinctTasks)),
    ).toBeVisible();

    await open(page, grimoirePath(desk.id, reading.id));
    const sourceTask = page.getByRole("listitem").filter({ hasText: READ });
    await expect(sourceTask.getByRole("checkbox")).toBeChecked();
  });
});
