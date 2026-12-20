// "use_case_schedule_activity" in use-cases/activities.md, in the browser: a
// Schedule passage's Add activity and Edit activity dialog sets an
// activity's name, hours, weekdays and linked task passages.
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
  SATURDAY,
  SUNDAY,
  WEEKDAYS,
} from "@/shared/domain/activities/activity-hours.ts";
import type { ActivityPlan } from "@/shared/domain/activities/activity-plan.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { ACTIVITIES_COPY as COPY } from "@/shared/presentation/copy/activities.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { PHONE_VIEWPORT, setViewport } from "../../support/stable/browser.ts";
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
const [saturdayName]: readonly [string, string] = COPY.weekdays[SATURDAY];
const ESSAY_PASSAGE = crypto.randomUUID();
const CHOICES: readonly ActivityChoice[] = [
  {
    id: ESSAY_PASSAGE,
    name: "Essay draft",
    grimoire: "Writing desk",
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
      ...plan,
    },
  };
}

// The user's example, in the order they were added.
const RELAXATION = activity("Relaxation", {
  startMinute: 1200,
  endMinute: 1439,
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

  test("use_case_schedule_activity: Add opens Add activity with the search's name, and Add activity saves its hours, weekdays and links", async () => {
    await render(schedule());
    await searchBox.fill("Reading");
    await addButton.click();

    await expect
      .element(addDialog.getByRole(...named("textbox", COPY.name)))
      .toHaveValue("Reading");

    await addDialog.getByLabelText(COPY.start).fill("19:00");
    await addDialog.getByLabelText(COPY.end).fill("23:59");
    await addDialog.getByRole(...named("checkbox", saturdayName)).click();
    await addDialog.getByRole(...named("checkbox", sundayName)).click();
    await addDialog.getByRole(...named("checkbox", "Essay draft")).click();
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
          endMinute: 1439,
          passageIds: [ESSAY_PASSAGE],
        },
      },
    });
  });
});
