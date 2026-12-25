import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { incrementTallyAction } from "@/actions/features/tallies/tally-actions.ts";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { GrimoireCardTasks } from "@/components/features/passages/grimoire-card-tasks.tsx";
import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { TASK_EDIT_COPY } from "@/copy/features/passages/task-edit.ts";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import {
  BOOKS,
  TALLY_GRIMOIRE,
  TALLY_PASSAGE_ID,
  WORDS,
  WORDS_ID,
} from "./tally-grimoire-samples.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const TALLY_WORDS = PASSAGES_COPY.wordsOf("tally");
const PASSAGE: Passage = {
  id: TALLY_PASSAGE_ID,
  name: "Counts",
  type: "tally",
};
// One digit more than an amount can hold before its point.
const TOO_MANY_DIGITS = 13;
const TOO_LARGE = "1".repeat(TOO_MANY_DIGITS);
const status = page.getByRole("status").filter({ hasText: TALLIES_COPY.saved });

const CONTENTS: readonly Task[] = TALLY_GRIMOIRE.tallies.map(
  ({ id, text }) => ({
    id,
    text,
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    day: null,
    cadence: "daily",
    createdAt: new Date("2026-11-10T08:00:00Z"),
  }),
);

function card(text: string): ReturnType<typeof page.getByRole> {
  return page.getByRole("listitem").filter({ has: page.getByText(text) });
}

async function renderOnGrimoires(): Promise<void> {
  await render(
    <GrimoireCardTasks
      label="Counts in Writing"
      grimoireId={GRIMOIRE_ID}
      passage={PASSAGE}
      contents={CONTENTS}
      tallies={TALLY_GRIMOIRE}
    />,
  );
}

function shownPassage(contents: readonly Task[]): JSX.Element {
  return (
    <EditablePassage
      view="page"
      grimoireId={GRIMOIRE_ID}
      passage={PASSAGE}
      contents={contents}
      moveGrimoires={[]}
      tallies={TALLY_GRIMOIRE}
    />
  );
}

async function renderPassage(): Promise<void> {
  await render(shownPassage(CONTENTS));
}

describe("a tally passage", () => {
  test("each tally is a card with today's total, its last seven days and its total", async () => {
    await renderPassage();

    const words = card(WORDS);

    await expect.element(words.getByText(TALLIES_COPY.today)).toBeVisible();
    await expect.element(words.getByText("250")).toBeVisible();
    await expect.element(words.getByText("4,738.5")).toBeVisible();

    const days = words.getByRole(...named("list", TALLIES_COPY.recentDays));

    await expect.element(days).toBeVisible();
    expect(days.getByRole("listitem").elements()).toHaveLength(TALLY_DAYS);
    await expect.element(days.getByText("Mon 23: 1,500.5")).toBeInTheDocument();
    await expect.element(days.getByText("Sat 21: −12")).toBeInTheDocument();
    await expect
      .element(card(BOOKS).getByText(`0${TALLIES_COPY.today}`))
      .toBeVisible();
    // A tally has no check-off and can't be made recurring.
    await expect.element(page.getByRole("checkbox")).not.toBeInTheDocument();

    await words
      .getByRole(...named("button", PASSAGES_COPY.actions(WORDS)))
      .click();

    await expect
      .element(page.getByRole(...named("menuitem", TALLY_WORDS.removeTask)))
      .toBeVisible();
  });

  test("the page, a tally's menu and its dialogs call it a tally", async () => {
    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
    await renderPassage();
    await expect.element(page.getByText("2 tallies")).toBeVisible();
    await expect
      .element(page.getByRole(...named("textbox", "Add tally")))
      .toBeVisible();

    const actions = card(WORDS).getByRole(
      ...named("button", PASSAGES_COPY.actions(WORDS)),
    );
    await actions.click();
    await page.getByRole(...named("menuitem", "Split tally")).click();
    const split = page.getByRole(...named("dialog", "Split tally"));

    await expect.element(split.getByText("New tallies")).toBeVisible();

    await split.getByRole(...named("button", PASSAGES_COPY.cancel)).click();
    await actions.click();
    await page.getByRole(...named("menuitem", "Move tally…")).click();
    const move = page.getByRole(...named("dialog", "Move tally"));

    await expect.element(move.getByText("This tally")).toBeVisible();

    await move.getByRole(...named("button", PASSAGES_COPY.cancel)).click();
    await actions.click();
    await page.getByRole(...named("menuitem", "Edit tally")).click();
    const edit = page.getByRole(...named("dialog", "Edit tally"));

    await expect
      .element(edit.getByRole(...named("textbox", "Tally")))
      .toHaveValue(WORDS);

    await edit.getByRole(...named("button", PASSAGES_COPY.cancel)).click();
    await actions.click();
    await page.getByRole(...named("menuitem", "Remove tally")).click();

    await expect.element(page.getByText("Tally removed.")).toBeVisible();
  });

  test("opens a number field on Increment and shows the new total for today before the server replies", async () => {
    const increment = holdAction(vi.mocked(incrementTallyAction));
    await renderPassage();

    await card(WORDS)
      .getByRole(...named("button", TALLIES_COPY.incrementOne(WORDS)))
      .click();
    const field = page.getByRole(
      ...named("spinbutton", TALLIES_COPY.incrementBy(WORDS)),
    );

    await expect.element(field).toHaveFocus();

    await field.fill("-2.75");
    await card(WORDS)
      .getByRole(...named("button", TALLIES_COPY.add))
      .click();

    await expect(increment.called).resolves.toStrictEqual([
      { grimoireId: GRIMOIRE_ID, id: WORDS_ID, amount: "-2.75" },
    ]);
    expect(incrementTallyAction).toHaveBeenCalledTimes(1);
    await expect.element(field).not.toBeInTheDocument();
    await expect.element(card(WORDS).getByText("247.25")).toBeVisible();
    await expect.element(status).not.toBeInTheDocument();

    increment.answer({ kind: "saved" });

    await expect.element(status).toHaveTextContent(TALLIES_COPY.saved);
  });

  test("a card of the Grimoires page adds one with Increment", async () => {
    vi.mocked(incrementTallyAction).mockResolvedValueOnce({ kind: "saved" });
    await renderOnGrimoires();
    await card(WORDS)
      .getByRole(...named("button", TALLIES_COPY.incrementOne(WORDS)))
      .click();

    await expect.element(status).toHaveTextContent(TALLIES_COPY.saved);
    expect(incrementTallyAction).toHaveBeenCalledExactlyOnceWith({
      grimoireId: GRIMOIRE_ID,
      id: WORDS_ID,
      amount: "1",
    });
  });

  test("refuses an amount with too many digits, and keeps it in its field", async () => {
    await renderPassage();
    await card(WORDS)
      .getByRole(...named("button", TALLIES_COPY.incrementOne(WORDS)))
      .click();
    const field = page.getByRole(
      ...named("spinbutton", TALLIES_COPY.incrementBy(WORDS)),
    );
    await field.fill(TOO_LARGE);
    await userEvent.keyboard("{Enter}");

    await expect
      .element(field)
      .toHaveAccessibleDescription(TALLIES_COPY.problems["invalid-amount"]);
    await expect.element(field).toHaveValue(Number(TOO_LARGE));
    expect(incrementTallyAction).not.toHaveBeenCalled();
  });

  test("closing an amount's field gives focus back to the button that opened it", async () => {
    await renderPassage();
    const edit = card(WORDS).getByRole(
      ...named("button", TALLIES_COPY.editTodayOf(WORDS)),
    );
    await edit.click();

    await expect
      .element(
        page.getByRole(...named("spinbutton", TALLIES_COPY.todayTotal(WORDS))),
      )
      .toHaveFocus();

    await card(WORDS)
      .getByRole(...named("button", TALLIES_COPY.cancel))
      .click();

    await expect.element(edit).toHaveFocus();

    await edit.click();

    await expect.element(edit).not.toBeInTheDocument();

    await userEvent.keyboard("{Escape}");

    await expect.element(edit).toHaveFocus();
  });

  test("removing a tally focuses the next card's first control", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    const view = await render(shownPassage(CONTENTS));
    await card(WORDS)
      .getByRole(...named("button", PASSAGES_COPY.actions(WORDS)))
      .click();
    await page.getByRole(...named("menuitem", TALLY_WORDS.removeTask)).click();
    await remove.called;
    // The card leaves while its neighbors' controls still wait for the save.
    await view.rerender(
      shownPassage(CONTENTS.filter(({ id }) => id !== WORDS_ID)),
    );
    remove.answer({ kind: "saved" });

    await expect.element(card(WORDS)).not.toBeInTheDocument();
    await expect
      .element(
        card(BOOKS).getByRole(
          ...named("button", TASK_EDIT_COPY.edit(TALLY_WORDS.editTask, BOOKS)),
        ),
      )
      .toHaveFocus();
  });

  test("a tally on a Grimoires card keeps focus on Increment after each save", async () => {
    await renderOnGrimoires();
    const button = card(WORDS).getByRole(
      ...named("button", TALLIES_COPY.incrementOne(WORDS)),
    );
    button.element().focus();
    const increment = holdAction(vi.mocked(incrementTallyAction));
    await userEvent.keyboard("{Enter}");
    await increment.called;

    await expect.element(button).toBeDisabled();
    await expect.element(button).not.toHaveFocus();

    increment.answer({ kind: "saved" });

    await expect.element(button).toHaveFocus();

    const refused = holdAction(vi.mocked(incrementTallyAction));
    await userEvent.keyboard("{Enter}");
    await refused.called;

    await expect.element(button).not.toHaveFocus();

    refused.answer({ kind: "problem" });

    await expect.element(button).toHaveFocus();
  });
});
