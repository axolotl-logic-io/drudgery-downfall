import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { HomeSchedules } from "@/components/features/home/home-schedules.tsx";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { TodayPassage } from "@/domain/features/schedules/passage-schedule.ts";
import { grimoireIdFixture } from "../../../../support/id-fixtures.ts";
import { named } from "../../../../support/stable/named.ts";

const DRAFT = "Draft the introduction";
const THESIS: TodayPassage = {
  grimoireId: grimoireIdFixture(),
  passageId: "a0c7c952-9f82-4640-9584-45e01b0c2513",
  name: "Thesis tasks",
  type: "task",
  grimoire: "Thesis",
  color: 0,
  hours: [{ id: "morning", startMinute: 480, endMinute: 720 }],
  tasks: [
    {
      id: "5d0f43d4-4b0c-4cb5-9d5c-3a8f3e1c0b21",
      text: DRAFT,
      checkedOff: false,
    },
  ],
};

describe("scheduled tasks on Home", () => {
  test("checking a task off says so", {
    tags: ["feedback-recovery"],
  }, async () => {
    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
    await render(<HomeSchedules passages={[THESIS]} date="2026-11-24" />);
    await page
      .getByRole(...named("checkbox", HOME_COPY.checkScheduledTask(DRAFT)))
      .click();

    await expect
      .element(page.getByText(PASSAGES_COPY.checkedOff))
      .toBeVisible();
  });
});
