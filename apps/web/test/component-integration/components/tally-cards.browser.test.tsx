// "use_case_tally_passages" in the browser: a tally list shows each tally as a
// counter card, with Increment and Edit today each opening a number field.
// What they save is the server tests'.

import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { incrementTallyAction } from "@/actions/tallies/tally-actions.ts";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import { TALLY_DAYS } from "@/shared/domain/tallies/tally.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { TALLIES_COPY } from "@/shared/presentation/copy/tallies.ts";
import { holdAction } from "../../support/hold-action-test-kit.ts";
import { named } from "../../support/stable/named.ts";
import {
  BOOKS,
  TALLY_GRIMOIRE,
  TALLY_PASSAGE_ID,
  WORDS,
  WORDS_ID,
} from "../tallies/tally-grimoire-fixtures.ts";

const PASSAGE: Passage = {
  id: TALLY_PASSAGE_ID,
  position: 1,
  name: "Counts",
  type: "tally",
  version: 2,
};
const status = page.getByRole("status").filter({ hasText: TALLIES_COPY.saved });

const CONTENTS: readonly Spell[] = TALLY_GRIMOIRE.tallies.map(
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
  return page
    .getByRole("listitem")
    .filter({ has: page.getByText(text, { exact: true }) });
}

async function renderPassage(): Promise<void> {
  await render(
    <EditablePassage
      view="page"
      questId={TALLY_GRIMOIRE.quest.id}
      list={PASSAGE}
      contents={CONTENTS}
      moveGrimoires={[]}
      tallies={TALLY_GRIMOIRE}
    />,
  );
}

describe("use_case_tally_passages", () => {
  test("each tally is a card with today's total, its last seven days and its total", {
    tags: ["discoverability"],
  }, async () => {
    await renderPassage();

    const words = card(WORDS);

    await expect
      .element(words.getByText(TALLIES_COPY.today, { exact: true }))
      .toBeVisible();
    await expect.element(words.getByText("250", { exact: true })).toBeVisible();
    await expect
      .element(words.getByText("4,738.5", { exact: true }))
      .toBeVisible();

    const days = words.getByRole(...named("list", TALLIES_COPY.recentDays));

    await expect.element(days).toBeVisible();
    expect(days.getByRole("listitem").elements()).toHaveLength(TALLY_DAYS);
    await expect
      .element(days.getByText(TALLIES_COPY.day("Mon", "23", "1,500.5")))
      .toBeInTheDocument();
    await expect
      .element(days.getByText(TALLIES_COPY.day("Sat", "21", "-12")))
      .toBeInTheDocument();
    await expect
      .element(card(BOOKS).getByText(`0${TALLIES_COPY.today}`, { exact: true }))
      .toBeVisible();
    // A tally has no check-off and can't be made recurring.
    await expect.element(page.getByRole("checkbox")).not.toBeInTheDocument();

    await words
      .getByRole(...named("button", PASSAGES_COPY.actions("tally")))
      .click();

    await expect
      .element(
        page.getByRole(
          ...named("menuitem", PASSAGES_COPY.removeSpell("tally")),
        ),
      )
      .toBeVisible();
  });

  test("opens a number field on Increment and shows the new total for today before the server replies", async () => {
    const increment = holdAction(vi.mocked(incrementTallyAction));
    await renderPassage();

    await card(WORDS)
      .getByRole(...named("button", TALLIES_COPY.increment))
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
      { questId: TALLY_GRIMOIRE.quest.id, id: WORDS_ID, amount: "-2.75" },
    ]);
    expect(incrementTallyAction).toHaveBeenCalledTimes(1);
    await expect.element(field).not.toBeInTheDocument();
    await expect
      .element(card(WORDS).getByText("247.25", { exact: true }))
      .toBeVisible();
    await expect.element(status).not.toBeInTheDocument();

    increment.answer({ kind: "saved" });

    await expect.element(status).toHaveTextContent(TALLIES_COPY.saved);
  });
});
