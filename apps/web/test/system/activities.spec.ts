import { expect } from "@playwright/test";
import { readSpellsNow } from "@/server/reads/passages/spell-reads.ts";
import { saveActivity } from "@/server/writes/activities/activity-writes.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import { writePassageContents } from "@/server/writes/passages/spell-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import { check, click, fill, open } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";

const WRITING = "Writing block";
const RESET = "Weekly reset";
const DRAFT = "Essay draft";
const READING = "Reading notes";
const OUTLINE = "Outline the next section";
const REVISE = "Revise the introduction";
const READ = "Read one source";
const START = "2020-01-01";
const END = "2090-12-31";
const EVERY_DAY = ACTIVITIES_COPY.weekdays.map((_, index) => index);
const [MONDAY]: readonly [string, string] = ACTIVITIES_COPY.weekdays[1];

async function workIn(
  user: User,
  questId: GrimoireId,
): Promise<{
  readonly draft: Passage;
  readonly reading: Passage;
  readonly readId: string;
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
  const readId = (await readSpellsNow(user.id, questId, reading.id))[0]?.id;
  requireTestCondition(readId !== undefined, "The reading task has an ID");
  return { draft, reading, readId };
}

test.describe("activities", () => {
  test("use_case_schedule_activity", async ({ account, page, testData }) => {
    const desk = await testData.quest("Writing desk");
    await workIn(account, desk.id);
    await logIn(page, account);
    const main = page.getByRole("main");
    await click(main.getByRole(...named("link", ACTIVITIES_COPY.title)));
    await click(main.getByRole(...named("link", ACTIVITIES_COPY.addActivity)));
    await fill(
      main.getByRole(...named("textbox", ACTIVITIES_COPY.name)),
      WRITING,
    );
    await fill(
      main.getByLabel(ACTIVITIES_COPY.start).filter({ visible: true }),
      START,
    );
    await fill(
      main.getByLabel(ACTIVITIES_COPY.end).filter({ visible: true }),
      END,
    );
    const passageChoices = main.getByRole(
      ...named("group", ACTIVITIES_COPY.wholePassages),
    );
    const monday = main.getByRole(...named("checkbox", MONDAY));
    await check(monday);
    await click(
      passageChoices.getByRole(...named("checkbox", containing(DRAFT))),
    );
    await click(main.getByRole(...named("checkbox", containing(READ))));
    await click(main.getByRole(...named("button", ACTIVITIES_COPY.save)));

    await expect(main.getByRole(...named("heading", WRITING))).toBeVisible();
    const week = main.getByRole(...named("region", ACTIVITIES_COPY.week));
    await click(week.getByRole(...named("button", containing(MONDAY))));
    await expect(week.getByRole("status")).toContainText(WRITING);
    await click(
      main.getByRole(...named("link", ACTIVITIES_COPY.editNamed(WRITING))),
    );

    await expect(
      main.getByLabel(ACTIVITIES_COPY.start).filter({ visible: true }),
    ).toHaveValue(START);
    await expect(
      main.getByLabel(ACTIVITIES_COPY.end).filter({ visible: true }),
    ).toHaveValue(END);
    await expect(monday).toBeChecked();
    await expect(
      passageChoices.getByRole(...named("checkbox", containing(DRAFT))),
    ).toBeChecked();
    await expect(
      main.getByRole(...named("checkbox", containing(READ))),
    ).toBeChecked();
  });

  test("use_case_activity_header_color", async ({
    account,
    page,
    testData,
  }) => {
    const desk = await testData.quest("Writing desk");
    const { draft } = await workIn(account, desk.id);
    const activity = {
      start: START,
      end: END,
      days: EVERY_DAY,
      passageIds: [draft.id],
      taskIds: [],
    };
    expect(await saveActivity(account.id, { ...activity, name: WRITING })).toBe(
      true,
    );
    expect(await saveActivity(account.id, { ...activity, name: RESET })).toBe(
      true,
    );
    await logIn(page, account);
    const header = page.getByRole("banner");
    const trail = header.getByRole(...named("region", SITE_COPY.breadcrumbs));
    await open(page, "/activities");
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
    const { draft, reading, readId } = await workIn(account, desk.id);
    expect(
      await saveActivity(account.id, {
        name: WRITING,
        start: START,
        end: END,
        days: EVERY_DAY,
        passageIds: [draft.id],
        taskIds: [readId],
      }),
    ).toBe(true);
    expect(
      await saveActivity(account.id, {
        name: RESET,
        start: START,
        end: END,
        days: EVERY_DAY,
        passageIds: [],
        taskIds: [readId],
      }),
    ).toBe(true);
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
