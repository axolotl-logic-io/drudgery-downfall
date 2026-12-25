import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  sampleGrimoireId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { GrimoireCardTasks } from "@/components/features/passages/grimoire-card-tasks.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { Task } from "@/domain/features/passages/task.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const GRIMOIRE_NAME = "Travel";
const TASKS = samplePassage({
  id: samplePassageId(),
  name: "Tasks",
});

const WATER = sampleTask({
  id: sampleTaskId(),
  text: "Water the plants",
  recurring: true,
  checkedOff: true,
});
const PASSPORT = sampleTask({ id: sampleTaskId(), text: "Renew the passport" });
const DENTIST = sampleTask({ id: sampleTaskId(), text: "Book the dentist" });
const STRETCH = sampleTask({
  id: sampleTaskId(),
  text: "Stretch for ten minutes",
  recurring: true,
});
const MAPS = sampleTask({
  id: sampleTaskId(),
  text: "Download the offline maps",
});
const BAGS = sampleTask({ id: sampleTaskId(), text: "Weigh the bags" });
const INK = sampleTask({
  id: sampleTaskId(),
  text: "Order printer ink",
  checkedOff: true,
});
const CONTENTS: readonly Task[] = [
  WATER,
  PASSPORT,
  DENTIST,
  STRETCH,
  MAPS,
  BAGS,
  INK,
];

async function renderCard(): Promise<void> {
  await renderInSite(
    <GrimoireCardTasks
      label={GRIMOIRES_PAGE_COPY.passageIn(TASKS.name, GRIMOIRE_NAME)}
      grimoireId={GRIMOIRE_ID}
      passage={TASKS}
      contents={CONTENTS}
    />,
  );
}

function card(): Locator {
  return page.getByRole(
    ...named(
      "region",
      GRIMOIRES_PAGE_COPY.passageIn(TASKS.name, GRIMOIRE_NAME),
    ),
  );
}

function checkboxOf({ text }: Task): Locator {
  return card()
    .getByRole("listitem")
    .filter({ hasText: text })
    .getByRole("checkbox");
}

describe("the tasks on a card of the Grimoires page", () => {
  test("lists every open task and checked-off recurring task, past the first few", async () => {
    await renderCard();

    await expect.element(checkboxOf(BAGS)).toBeVisible();
    await expect.element(checkboxOf(WATER)).toBeChecked();
    await expect.element(card().getByText(INK.text)).not.toBeInTheDocument();
    expect(card().getByRole("checkbox").elements()).toHaveLength(
      CONTENTS.length - 1,
    );
  });

  test("keeps focus on a recurring task's checkbox while its check-off saves", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderCard();
    checkboxOf(STRETCH).element().focus();

    await userEvent.keyboard(" ");

    await expect(check.called).resolves.toStrictEqual([
      {
        grimoireId: GRIMOIRE_ID,
        passageId: TASKS.id,
        change: { kind: "check", id: STRETCH.id, checkedOff: true },
      },
    ]);
    await expect.element(checkboxOf(STRETCH)).toBeChecked();
    await expect.element(checkboxOf(STRETCH)).toHaveFocus();
    await expect
      .element(checkboxOf(STRETCH))
      .toHaveAttribute("aria-disabled", "true");

    // A second press while the first saves changes nothing.
    await userEvent.keyboard(" ");

    expect(changeTaskAction).toHaveBeenCalledExactlyOnceWith({
      grimoireId: GRIMOIRE_ID,
      passageId: TASKS.id,
      change: { kind: "check", id: STRETCH.id, checkedOff: true },
    });

    check.answer(savedWithHistory(GRIMOIRE_ID, TASKS.id, 1));
  });

  test("moves focus to the next task's checkbox when a one-off task leaves", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderCard();
    checkboxOf(PASSPORT).element().focus();

    await userEvent.keyboard(" ");

    await expect(check.called).resolves.toHaveLength(1);
    await expect
      .element(card().getByText(PASSPORT.text))
      .not.toBeInTheDocument();
    await expect.element(checkboxOf(DENTIST)).toHaveFocus();

    check.answer(savedWithHistory(GRIMOIRE_ID, TASKS.id, 1));
  });
});
