import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import {
  incrementTallyAction,
  undoIncrementAction,
} from "@/actions/features/tallies/tally-actions.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import {
  AMOUNT_DECIMAL_PLACES,
  AMOUNT_WHOLE_DIGITS,
  TALLY_DAYS,
} from "@/shared/constants/tallies.ts";
import { EditablePassage } from "@/web/features/passages/editable-passage.tsx";
import { GrimoireCardTasks } from "@/web/features/passages/grimoire-card-tasks.tsx";
import {
  BOOKS,
  TALLY_GRIMOIRE,
  TALLY_PASSAGE_ID,
  WORDS,
  WORDS_ID,
} from "./tally-grimoire-samples.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const PASSAGE = samplePassage({
  id: TALLY_PASSAGE_ID,
  name: "Counts",
  type: "tally",
});
const TOO_MANY_DIGITS = 13;
const TOO_LARGE = "1".repeat(TOO_MANY_DIGITS);
const SAVED = { kind: "saved", date: TALLY_GRIMOIRE.today } as const;
const status = page.getByRole("status").filter({ hasText: t("tallies.saved") });

const CONTENTS = TALLY_GRIMOIRE.tallies.map(({ id, text }) => sampleTask({ id, text }));

function card(text: string): Locator {
  return page.getByRole("listitem").filter({ has: page.getByText(text) });
}

async function renderOnGrimoires(): Promise<void> {
  await renderInSite(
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
  await renderInSite(shownPassage(CONTENTS));
}

describe("a tally passage", () => {
  test("each tally is a card with today's total, its last seven days and its total", async () => {
    await renderPassage();

    const words = card(WORDS);

    await expect.element(words.getByText(t("tallies.today"))).toBeVisible();
    await expect.element(words.getByText("250")).toBeVisible();
    await expect.element(words.getByText("4,738.5")).toBeVisible();

    const days = words.getByRole(...named("list", t("tallies.recentDays")));

    await expect.element(days).toBeVisible();
    expect(days.getByRole("listitem").elements()).toHaveLength(TALLY_DAYS);
    await expect.element(days.getByText("Mon 23: 1,500.5")).toBeInTheDocument();
    await expect.element(days.getByText("Sat 21: −12")).toBeInTheDocument();
    await expect.element(card(BOOKS).getByText(`0${t("tallies.today")}`)).toBeVisible();
    await expect.element(page.getByRole("checkbox")).not.toBeInTheDocument();

    await words.getByRole(...named("button", t("passages.actions", { text: WORDS }))).click();

    await expect
      .element(page.getByRole(...named("menuitem", t("tallyWords.removeTask"))))
      .toBeVisible();
  });

  test("the page, a tally's menu and its dialogs call it a tally", async () => {
    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
    await renderPassage();
    await expect
      .element(page.getByRole(...named("textbox", t("tallyWords.addTask"))))
      .toBeVisible();

    const actions = card(WORDS).getByRole(
      ...named("button", t("passages.actions", { text: WORDS })),
    );
    await actions.click();
    await page.getByRole(...named("menuitem", t("tallyWords.split.title"))).click();
    const split = page.getByRole(...named("dialog", t("tallyWords.split.title")));

    await expect.element(split.getByText(t("tallyWords.split.parts"))).toBeVisible();

    await split.getByRole(...named("button", t("passages.cancel"))).click();
    await actions.click();
    await page.getByRole(...named("menuitem", t("tallyWords.move.menu"))).click();
    const move = page.getByRole(...named("dialog", t("tallyWords.move.title")));

    await expect.element(move.getByText(t("tallyWords.move.original"))).toBeVisible();

    await move.getByRole(...named("button", t("passages.cancel"))).click();
    await actions.click();
    await page.getByRole(...named("menuitem", t("tallyWords.editTask"))).click();
    const edit = page.getByRole(...named("dialog", t("tallyWords.editTask")));

    await expect
      .element(edit.getByRole(...named("textbox", t("tallyWords.task"))))
      .toHaveValue(WORDS);

    await edit.getByRole(...named("button", t("passages.cancel"))).click();
    await actions.click();
    await page.getByRole(...named("menuitem", t("tallyWords.removeTask"))).click();

    await expect.element(page.getByText(t("tallyWords.taskRemoved"))).toBeVisible();
  });

  test("opens a number field on Increment and shows the new total for today before the server replies", async () => {
    const increment = holdAction(vi.mocked(incrementTallyAction));
    await renderPassage();

    await card(WORDS)
      .getByRole(...named("button", t("tallies.incrementOne", { name: WORDS })))
      .click();
    const field = page.getByRole(
      ...named("spinbutton", t("tallies.incrementBy", { tally: WORDS })),
    );

    await expect.element(field).toHaveFocus();

    await field.fill("-2.75");
    await card(WORDS)
      .getByRole(...named("button", t("tallies.add")))
      .click();

    await expect(increment.called).resolves.toStrictEqual([
      { grimoireId: GRIMOIRE_ID, id: WORDS_ID, amount: "-2.75" },
    ]);
    expect(incrementTallyAction).toHaveBeenCalledTimes(1);
    await expect.element(field).not.toBeInTheDocument();
    await expect.element(card(WORDS).getByText("247.25")).toBeVisible();
    await expect.element(status).not.toBeInTheDocument();

    increment.answer(SAVED);

    await expect.element(status).toHaveTextContent(t("tallies.saved"));
  });

  test("the notification's Undo takes the amount off the day it was counted on", async () => {
    const date = "2026-11-23";
    vi.mocked(incrementTallyAction).mockResolvedValueOnce({ ...SAVED, date });
    const undo = holdAction(vi.mocked(undoIncrementAction));
    await renderPassage();
    await card(WORDS)
      .getByRole(...named("button", t("tallies.incrementOne", { name: WORDS })))
      .click();
    await page
      .getByRole(...named("spinbutton", t("tallies.incrementBy", { tally: WORDS })))
      .fill("2.75");
    await card(WORDS)
      .getByRole(...named("button", t("tallies.add")))
      .click();

    await expect.element(status).toHaveTextContent(t("tallies.saved"));

    await page.getByRole(...named("button", t("passages.undo"))).click();

    await expect(undo.called).resolves.toStrictEqual([
      { grimoireId: GRIMOIRE_ID, id: WORDS_ID, date, amount: "2.75" },
    ]);
    await expect.element(card(WORDS).getByText("Mon 23: 1,497.75")).toBeInTheDocument();

    undo.answer({ ...SAVED, date });

    await expect.element(page.getByText(t("passages.undoneChange"))).toBeVisible();
    await expect
      .element(page.getByRole(...named("button", t("passages.undo"))))
      .not.toBeInTheDocument();
  });

  test("a card of the Grimoires page adds one with Increment", async () => {
    vi.mocked(incrementTallyAction).mockResolvedValueOnce(SAVED);
    await renderOnGrimoires();
    await card(WORDS)
      .getByRole(...named("button", t("tallies.incrementOne", { name: WORDS })))
      .click();

    await expect.element(status).toHaveTextContent(t("tallies.saved"));
    expect(incrementTallyAction).toHaveBeenCalledExactlyOnceWith({
      grimoireId: GRIMOIRE_ID,
      id: WORDS_ID,
      amount: "1",
    });
  });

  test("refuses an amount with too many digits, and keeps it in its field", async () => {
    await renderPassage();
    await card(WORDS)
      .getByRole(...named("button", t("tallies.incrementOne", { name: WORDS })))
      .click();
    const field = page.getByRole(
      ...named("spinbutton", t("tallies.incrementBy", { tally: WORDS })),
    );
    await field.fill(TOO_LARGE);
    await userEvent.keyboard("{Enter}");

    await expect.element(field).toHaveAccessibleDescription(
      t("tallies.problems.invalid-amount", {
        whole: AMOUNT_WHOLE_DIGITS,
        decimals: AMOUNT_DECIMAL_PLACES,
      }),
    );
    await expect.element(field).toHaveValue(Number(TOO_LARGE));
    expect(incrementTallyAction).not.toHaveBeenCalled();
  });

  test("closing an amount's field gives focus back to the button that opened it", async () => {
    await renderPassage();
    const edit = card(WORDS).getByRole(
      ...named("button", t("tallies.editTodayOf", { tally: WORDS })),
    );
    await edit.click();

    await expect
      .element(page.getByRole(...named("spinbutton", t("tallies.todayTotal", { tally: WORDS }))))
      .toHaveFocus();

    await card(WORDS)
      .getByRole(...named("button", t("tallies.cancel")))
      .click();

    await expect.element(edit).toHaveFocus();

    await edit.click();

    await expect.element(edit).not.toBeInTheDocument();

    await userEvent.keyboard("{Escape}");

    await expect.element(edit).toHaveFocus();
  });

  test("removing a tally focuses the next card's first control", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    const view = await renderInSite(shownPassage(CONTENTS));
    await card(WORDS)
      .getByRole(...named("button", t("passages.actions", { text: WORDS })))
      .click();
    await page.getByRole(...named("menuitem", t("tallyWords.removeTask"))).click();
    await remove.called;
    await view.rerender(shownPassage(CONTENTS.filter(({ id }) => id !== WORDS_ID)));
    remove.answer({ kind: "saved" });

    await expect.element(card(WORDS)).not.toBeInTheDocument();
    await expect
      .element(
        card(BOOKS).getByRole(
          ...named(
            "button",
            t("taskEdit.edit", {
              label: t("tallyWords.editTask"),
              text: BOOKS,
            }),
          ),
        ),
      )
      .toHaveFocus();
  });

  test("a tally on a Grimoires card keeps focus on Increment after each save", async () => {
    await renderOnGrimoires();
    const button = card(WORDS).getByRole(
      ...named("button", t("tallies.incrementOne", { name: WORDS })),
    );
    button.element().focus();
    const increment = holdAction(vi.mocked(incrementTallyAction));
    await userEvent.keyboard("{Enter}");
    await increment.called;

    await expect.element(button).toBeDisabled();
    await expect.element(button).not.toHaveFocus();

    increment.answer(SAVED);

    await expect.element(button).toHaveFocus();

    const refused = holdAction(vi.mocked(incrementTallyAction));
    await userEvent.keyboard("{Enter}");
    await refused.called;

    await expect.element(button).not.toHaveFocus();

    refused.answer({ kind: "problem" });

    await expect.element(button).toHaveFocus();
  });
});
