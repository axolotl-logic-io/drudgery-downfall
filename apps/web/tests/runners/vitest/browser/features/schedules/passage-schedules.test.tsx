import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  readPassageSchedulesAction,
  removePassageScheduleAction,
  savePassageScheduleAction,
} from "@/actions/features/schedules/schedule-actions.ts";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import { EVERY_DAY, MONDAY } from "@/constants/features/schedules/schedules.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { PassageSchedule } from "@/domain/features/schedules/passage-schedule.ts";
import { named } from "../../../../../shared/stable/named.ts";
import {
  sampleGrimoireId,
  samplePassageId,
} from "../../../shared/id-test-kit.ts";
import { holdAction } from "../../shared/hold-action-test-kit.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const TASKS: Passage = {
  id: samplePassageId(),
  position: 0,
  name: "Tasks",
  type: "task",
  version: 1,
};
const SCHEDULE: PassageSchedule = {
  id: crypto.randomUUID(),
  days: [...EVERY_DAY],
  startMinute: 540,
  endMinute: 660,
  color: 0,
};
const WHEN = "9:00 AM–11:00 AM · Every day";
const MONDAY_NAME: string = SCHEDULES_COPY.weekdays[MONDAY][0];
const DROPPED = new TypeError("Failed to fetch");

function button(name: string): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", name));
}

function dialog(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("dialog", PASSAGES_COPY.settings));
}

function scheduleForm(name: string): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("form", name));
}

async function openSettings(): Promise<void> {
  await render(
    <PassageSettings
      grimoireId={GRIMOIRE_ID}
      passage={TASKS}
      grimoires={[]}
      count={0}
    />,
  );
  await button(PASSAGES_COPY.settings).click();
}

// Opens the settings and the form that adds a schedule.
async function openAdding(): Promise<ReturnType<typeof page.getByRole>> {
  await openSettings();
  await button(SCHEDULES_COPY.add).click();
  return scheduleForm(SCHEDULES_COPY.addForm);
}

describe("a passage's schedules", () => {
  beforeEach(() => {
    vi.mocked(readPassageSchedulesAction).mockResolvedValueOnce({
      kind: "saved",
      schedules: [SCHEDULE],
    });
  });

  test("a schedule's form takes focus, and Escape closes only the form and gives focus back", async () => {
    const adding = await openAdding();

    await expect
      .element(adding.getByLabelText(SCHEDULES_COPY.start))
      .toHaveFocus();

    await userEvent.keyboard("{Escape}");

    await expect.element(adding).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
    await expect.element(button(SCHEDULES_COPY.add)).toHaveFocus();

    await button(SCHEDULES_COPY.edit(WHEN)).click();
    const editing = scheduleForm(SCHEDULES_COPY.editForm);

    await expect
      .element(editing.getByLabelText(SCHEDULES_COPY.start))
      .toHaveFocus();

    await editing.getByRole(...named("button", SCHEDULES_COPY.cancel)).click();

    await expect.element(button(SCHEDULES_COPY.edit(WHEN))).toHaveFocus();
  });

  test("a new schedule needs a day, and saves with its hours and days", async () => {
    vi.mocked(savePassageScheduleAction).mockResolvedValueOnce({
      kind: "saved",
      schedules: [SCHEDULE],
    });
    const form = await openAdding();
    const add = form.getByRole(...named("button", SCHEDULES_COPY.add));
    await add.click();

    await expect
      .element(form.getByRole("alert"))
      .toHaveTextContent(SCHEDULES_COPY.problems.days);
    expect(savePassageScheduleAction).not.toHaveBeenCalled();

    await form.getByRole(...named("checkbox", MONDAY_NAME)).click();
    await add.click();

    await expect.element(form).not.toBeInTheDocument();
    // The second schedule takes the second color.
    expect(savePassageScheduleAction).toHaveBeenCalledExactlyOnceWith(
      GRIMOIRE_ID,
      TASKS.id,
      { days: [MONDAY], startMinute: 540, endMinute: 600, color: 1 },
      // A new schedule has no id yet.
      undefined,
    );
  });

  test("the dialog stays open until a schedule is saved", async () => {
    const save = holdAction(vi.mocked(savePassageScheduleAction));
    await openSettings();
    await button(SCHEDULES_COPY.edit(WHEN)).click();
    await button(SCHEDULES_COPY.save).click();
    await save.called;

    await expect.element(button(PASSAGES_COPY.closeSettings)).toBeDisabled();

    await userEvent.keyboard("{Escape}");

    await expect.element(dialog()).toBeVisible();

    save.answer({ kind: "saved", schedules: [SCHEDULE] });

    await expect
      .element(button(PASSAGES_COPY.closeSettings))
      .not.toBeDisabled();
    await expect.element(page.getByText(SCHEDULES_COPY.saved)).toBeVisible();
  });

  test("undo puts a removed schedule back", async () => {
    vi.mocked(removePassageScheduleAction).mockResolvedValueOnce({
      kind: "saved",
      schedules: [],
    });
    vi.mocked(savePassageScheduleAction).mockResolvedValueOnce({
      kind: "saved",
      schedules: [SCHEDULE],
    });
    await openSettings();
    const remove = button(SCHEDULES_COPY.remove(WHEN));
    await remove.click();

    await expect.element(page.getByText(SCHEDULES_COPY.removed)).toBeVisible();
    await expect.element(remove).not.toBeInTheDocument();

    await button(PASSAGES_COPY.undo).click();

    await expect.element(remove).toBeVisible();
    await expect.element(page.getByText(SCHEDULES_COPY.restored)).toBeVisible();
    const { id: _id, ...request } = SCHEDULE;
    expect(savePassageScheduleAction).toHaveBeenLastCalledWith(
      GRIMOIRE_ID,
      TASKS.id,
      request,
    );
  });
});

describe("a schedule request that gets no answer", () => {
  function failure(): ReturnType<typeof page.getByRole> {
    return page
      .getByRole("alert")
      .filter({ hasText: PASSAGES_COPY.saveFailed });
  }

  test("says that the schedules can't be shown when it was reading them", async () => {
    vi.mocked(readPassageSchedulesAction).mockRejectedValueOnce(DROPPED);
    await openSettings();

    await expect
      .element(dialog().getByRole("alert"))
      .toHaveTextContent(SCHEDULES_COPY.loadProblem);
  });

  test("keeps the draft when it was saving one", async () => {
    vi.mocked(savePassageScheduleAction).mockRejectedValueOnce(DROPPED);
    const form = await openAdding();
    const start = form.getByLabelText(SCHEDULES_COPY.start);
    await start.fill("07:15");
    await form.getByRole(...named("checkbox", MONDAY_NAME)).click();
    await form.getByRole(...named("button", SCHEDULES_COPY.add)).click();

    await expect.element(failure()).toBeVisible();
    await expect.element(start).toHaveValue("07:15");
    await expect
      .element(form.getByRole(...named("checkbox", MONDAY_NAME)))
      .toBeChecked();
  });

  test("keeps the schedule when it was removing it", async () => {
    vi.mocked(readPassageSchedulesAction).mockResolvedValueOnce({
      kind: "saved",
      schedules: [SCHEDULE],
    });
    vi.mocked(removePassageScheduleAction).mockRejectedValueOnce(DROPPED);
    await openSettings();
    const remove = button(SCHEDULES_COPY.remove(WHEN));
    await remove.click();

    await expect.element(failure()).toBeVisible();
    await expect.element(remove).toBeVisible();
  });
});
