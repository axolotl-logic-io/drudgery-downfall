// "use_case_schedule_activity" in use-cases/activities.md, in the browser:
// a Schedule passage's page lists its activities in the order of their day,
// each with its color, hours and weekdays; and its Add activity and Edit
// activity dialog sets an activity's name, hours, weekdays and linked work.
// What each change saves is the server tests'.

import type { JSX } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { readActivityChoicesAction } from "@/actions/activities/activity-choice-actions.ts";
import { changeSpellAction } from "@/actions/passages/spell-actions.ts";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import type { ActivityChoice } from "@/shared/contracts/activities.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import {
  EVERY_DAY,
  FRIDAY,
  MONDAY,
  SATURDAY,
  SUNDAY,
  WEEKDAYS,
} from "@/shared/domain/activities/activity-hours.ts";
import type { ActivityPlan } from "@/shared/domain/activities/activity-plan.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { ACTIVITIES_COPY as COPY } from "@/shared/presentation/copy/activities.ts";
import { EDITABLE_LIST_COPY } from "@/shared/presentation/copy/editable-list.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import {
  NARROWEST_VIEWPORT,
  PHONE_VIEWPORT,
  setViewport,
} from "../../support/stable/browser.ts";
import { named } from "../../support/stable/named.ts";
import { savedWithHistory } from "../passages/saved-passage-change.ts";
import { applyTheme } from "../themes/theme-test-kit.ts";

const GRIMOIRE_ID = grimoireIdFixture();
const WEEK: Passage = {
  id: PASSAGE_ID.parse(crypto.randomUUID()),
  position: 2,
  name: "Week",
  type: "schedule",
  version: 7,
};
const [sundayName]: readonly [string, string] = COPY.weekdays[SUNDAY];
const [mondayName]: readonly [string, string] = COPY.weekdays[MONDAY];
const [fridayName]: readonly [string, string] = COPY.weekdays[FRIDAY];
const [saturdayName]: readonly [string, string] = COPY.weekdays[SATURDAY];
const REORDER_HANDLE = /^Reorder/u;
const ESSAY_PASSAGE = crypto.randomUUID();
const OUTLINE_TASK = crypto.randomUUID();
const CHOICES: readonly ActivityChoice[] = [
  {
    id: ESSAY_PASSAGE,
    name: "Essay draft",
    grimoire: "Writing desk",
    tasks: [{ id: OUTLINE_TASK, text: "Outline the next section" }],
  },
];

function activity(text: string, plan: Partial<ActivityPlan>): Spell {
  return {
    id: SPELL_ID.parse(crypto.randomUUID()),
    text,
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    day: null,
    cadence: "daily",
    createdAt: new Date("2026-12-01T08:00:00Z"),
    activity: {
      days: [...EVERY_DAY],
      startMinute: 480,
      endMinute: 720,
      color: 0,
      passageIds: [],
      taskIds: [],
      ...plan,
    },
  };
}

// The user's example, in the order they were added.
const RELAXATION = activity("Relaxation", {
  startMinute: 1200,
  endMinute: 1440,
  color: 0,
});
const CHORES = activity("Morning chores", { color: 1 });
const WORK = activity("Work tasks", {
  startMinute: 720,
  endMinute: 1200,
  days: [...WEEKDAYS],
  color: 2,
  passageIds: [ESSAY_PASSAGE],
});
const ACTIVITIES: readonly Spell[] = [RELAXATION, CHORES, WORK];

function schedule(contents: readonly Spell[] = ACTIVITIES): JSX.Element {
  return (
    <EditablePassage
      view="page"
      questId={GRIMOIRE_ID}
      list={WEEK}
      contents={contents}
      moveGrimoires={[]}
      tallies={undefined}
    />
  );
}

const searchBox = page.getByRole(
  ...named("searchbox", PASSAGE_PAGE_COPY.searchIn(WEEK.type, WEEK.name)),
);
const addButton = page.getByRole(...named("button", PASSAGE_PAGE_COPY.add));
const addDialog = page.getByRole(...named("dialog", COPY.addTitle(WEEK.name)));
const editDialog = page.getByRole(...named("dialog", COPY.editTitle));

function row(text: string): ReturnType<typeof page.getByRole> {
  return page.getByRole("listitem").filter({ hasText: text });
}

describe("Schedule passage page", () => {
  beforeEach(async () => {
    applyTheme();
    await setViewport(PHONE_VIEWPORT);
    vi.mocked(readActivityChoicesAction).mockResolvedValue(CHOICES);
  });

  afterEach(() => {
    vi.mocked(changeSpellAction).mockReset();
    vi.mocked(readActivityChoicesAction).mockReset();
  });

  test("use_case_schedule_activity: activities show in the order of their day with their hours and weekdays, and can't be reordered, split or moved", async () => {
    await render(schedule());

    await expect
      .element(
        row(CHORES.text).getByText(COPY.when("8:00 AM–12:00 PM", "Every day")),
      )
      .toBeVisible();
    await expect
      .element(
        row(WORK.text).getByText(
          COPY.when("12:00 PM–8:00 PM", "Mon, Tue, Wed, Thu, Fri"),
        ),
      )
      .toBeVisible();
    await expect
      .element(
        row(RELAXATION.text).getByText(
          COPY.when("8:00 PM–12:00 AM", "Every day"),
        ),
      )
      .toBeVisible();
    expect(
      row(CHORES.text)
        .element()
        .compareDocumentPosition(row(WORK.text).element()),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      row(WORK.text)
        .element()
        .compareDocumentPosition(row(RELAXATION.text).element()),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      page.getByRole(...named("button", REORDER_HANDLE)).elements(),
    ).toHaveLength(0);

    await row(CHORES.text)
      .getByRole(...named("button", PASSAGES_COPY.actions(WEEK.type)))
      .click();

    await expect
      .element(
        page.getByRole(
          ...named("menuitem", PASSAGES_COPY.editSpell(WEEK.type)),
        ),
      )
      .toBeVisible();
    expect(
      page
        .getByRole("menuitem")
        .elements()
        .map((item) => item.textContent),
    ).toStrictEqual([
      PASSAGES_COPY.editSpell(WEEK.type),
      PASSAGES_COPY.removeSpell(WEEK.type),
    ]);
  });

  test("use_case_schedule_activity: Add opens Add activity with the search's name, and Add activity saves its hours, weekdays and links", async () => {
    await render(schedule());
    await searchBox.fill("Reading");
    await addButton.click();

    await expect
      .element(addDialog.getByRole(...named("textbox", COPY.name)))
      .toHaveValue("Reading");

    await addDialog.getByLabelText(COPY.start).fill("19:00");
    await addDialog.getByLabelText(COPY.end).fill("00:00");
    await addDialog.getByRole(...named("checkbox", saturdayName)).click();
    await addDialog.getByRole(...named("checkbox", sundayName)).click();
    await addDialog
      .getByRole(...named("checkbox", "Outline the next section"))
      .click();
    vi.mocked(changeSpellAction).mockResolvedValueOnce(
      savedWithHistory(GRIMOIRE_ID, WEEK.id, WEEK.version + 1),
    );
    await addDialog.getByRole(...named("button", COPY.add)).click();

    await expect.element(addDialog).not.toBeInTheDocument();
    expect(changeSpellAction).toHaveBeenCalledWith({
      questId: GRIMOIRE_ID,
      listId: WEEK.id,
      change: {
        kind: "add",
        text: "Reading",
        activity: {
          days: [SUNDAY, SATURDAY],
          startMinute: 1140,
          endMinute: 1440,
          passageIds: [],
          taskIds: [OUTLINE_TASK],
        },
      },
    });
  });

  test("use_case_schedule_activity: without a weekday, or with an end before the start, the dialog stays open with the reason", async () => {
    await render(schedule());
    await addButton.click();
    await addDialog.getByRole(...named("textbox", COPY.name)).fill("Reading");
    await addDialog.getByRole(...named("button", COPY.add)).click();

    await expect.element(addDialog.getByText(COPY.problems.days)).toBeVisible();

    await addDialog.getByRole(...named("checkbox", mondayName)).click();
    await addDialog.getByLabelText(COPY.start).fill("18:00");
    await addDialog.getByLabelText(COPY.end).fill("17:00");
    await addDialog.getByRole(...named("button", COPY.add)).click();

    await expect
      .element(addDialog.getByText(COPY.problems.times))
      .toBeVisible();
    expect(changeSpellAction).not.toHaveBeenCalled();
  });

  test("use_case_schedule_activity: an activity's name opens Edit activity on its plan, whose Save saves its name and plan together", async () => {
    await render(schedule());
    await row(WORK.text)
      .getByRole(
        ...named(
          "button",
          EDITABLE_LIST_COPY.edit(
            PASSAGES_COPY.editSpell(WEEK.type),
            WORK.text,
          ),
        ),
      )
      .click();

    await expect
      .element(editDialog.getByRole(...named("textbox", COPY.name)))
      .toHaveValue(WORK.text);
    await expect
      .element(editDialog.getByLabelText(COPY.start))
      .toHaveValue("12:00");
    await expect
      .element(editDialog.getByLabelText(COPY.end))
      .toHaveValue("20:00");
    await expect
      .element(editDialog.getByRole(...named("checkbox", sundayName)))
      .not.toBeChecked();
    await expect
      .element(editDialog.getByRole(...named("checkbox", "Essay draft")))
      .toBeChecked();
    await expect
      .element(editDialog.getByText(COPY.color(COPY.colors[2])))
      .toBeVisible();

    await editDialog.getByRole(...named("textbox", COPY.name)).fill("Work");
    await editDialog.getByRole(...named("checkbox", fridayName)).click();
    vi.mocked(changeSpellAction).mockResolvedValueOnce(
      savedWithHistory(GRIMOIRE_ID, WEEK.id, WEEK.version + 1),
    );
    await editDialog.getByRole(...named("button", COPY.save)).click();

    await expect.element(editDialog).not.toBeInTheDocument();
    expect(changeSpellAction).toHaveBeenCalledWith({
      questId: GRIMOIRE_ID,
      listId: WEEK.id,
      change: {
        kind: "activity",
        id: WORK.id,
        text: "Work",
        activity: {
          days: WEEKDAYS.filter((day) => day !== FRIDAY),
          startMinute: 720,
          endMinute: 1200,
          passageIds: [ESSAY_PASSAGE],
          taskIds: [],
        },
      },
    });
  });

  test("use_case_schedule_activity: when the task passages can't be read, the dialog says so", async () => {
    vi.mocked(readActivityChoicesAction).mockRejectedValue(
      new Error("offline"),
    );
    await render(schedule());
    await addButton.click();

    await expect
      .element(addDialog.getByText(COPY.choicesProblem))
      .toBeVisible();
    await expect
      .element(addDialog.getByRole(...named("button", COPY.add)))
      .not.toBeInTheDocument();
  });

  test("use_case_schedule_activity: at 320 px the page and the dialog fit with nothing to scroll sideways", {
    tags: ["visual-pointer"],
  }, async () => {
    await setViewport(NARROWEST_VIEWPORT);
    await render(schedule());

    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      NARROWEST_VIEWPORT.width,
    );

    await addButton.click();

    await expect
      .element(addDialog.getByRole(...named("textbox", COPY.name)))
      .toBeVisible();

    const panel = addDialog.element();

    expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      NARROWEST_VIEWPORT.width,
    );
  });
});
