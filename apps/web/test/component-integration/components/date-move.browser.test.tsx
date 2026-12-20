// "use_case_prophecies_passages" in use-cases/passages.md, in the browser: a list
// item moved to a Dates list opens a dialog that chooses its day, and
// saves the move with it; Cancel moves nothing. A date moved from one
// Dates list to another keeps its day and moves at once. What the move saves is the
// server tests'. Today is the issue's Background's, Monday 30 November 2026.

import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeSpellAction } from "@/actions/passages/spell-actions.ts";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import { holdAction } from "../../support/hold-action-test-kit.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { named } from "../../support/stable/named.ts";

const GRIMOIRE_ID = grimoireIdFixture();
const TODAY = "2026-11-30";
const IDEAS: Passage = {
  id: PASSAGE_ID.parse("4b8d2f6a-1c3e-4a7b-9d5f-0e2c4a6b8d1f"),
  position: 0,
  name: "Ideas",
  type: "plain",
  version: 2,
};
const DEADLINES: Passage = {
  id: PASSAGE_ID.parse("9e1c5a3d-7b2f-4d6e-8a0c-3f5b7d9e1a2c"),
  position: 1,
  name: "Deadlines",
  type: "date",
  version: 4,
};
const ABSTRACT: Spell = {
  id: SPELL_ID.parse("1f3a5c7e-9b2d-4f6a-8c0e-2d4f6a8c0e1b"),
  text: "Conference abstract due",
  taskNumber: null,
  checkedOff: false,
  recurring: false,
  day: null,
  cadence: "daily",
  createdAt: new Date("2026-11-10T08:00:00Z"),
};

const dialog = page.getByRole(
  ...named("dialog", PASSAGES_COPY.chooseMoveDay(DEADLINES.name)),
);

function dayButton(day: string): ReturnType<typeof page.getByRole> {
  return dialog.getByRole(...named("button", dayWords(day, TODAY).name));
}

async function moveToDeadlines(): Promise<void> {
  await render(
    <EditablePassage
      view="page"
      questId={GRIMOIRE_ID}
      list={IDEAS}
      contents={[ABSTRACT]}
      moveGrimoires={[
        {
          id: GRIMOIRE_ID,
          name: "Thesis",
          active: true,
          sharing: { kind: "private" },
          nextTaskNumber: 1,
          today: TODAY,
          passages: [IDEAS, DEADLINES],
        },
      ]}
      today={TODAY}
    />,
  );
  await page
    .getByRole("listitem")
    .filter({ hasText: ABSTRACT.text })
    .getByRole(...named("button", PASSAGES_COPY.actions("plain")))
    .click();
  await page
    .getByRole(...named("menuitem", PASSAGES_COPY.move("plain").menu))
    .click();
  await page
    .getByRole(...named("button", PASSAGES_COPY.move("plain").title))
    .click();
}

describe("date move", () => {
  afterEach(() => {
    vi.mocked(changeSpellAction).mockReset();
  });

  describe("use_case_prophecies_passages: moving into a Dates list", () => {
    test("asks for the day when moving to a Dates list, offers today first and moves the list item with the chosen day", async () => {
      await moveToDeadlines();

      await expect.element(dialog).toBeVisible();
      await expect.element(dialog.getByText(ABSTRACT.text)).toBeVisible();
      await expect
        .element(dialog.getByRole(...named("textbox", DATES_COPY.dialog.text)))
        .not.toBeInTheDocument();
      await expect.element(dayButton(TODAY)).toHaveFocus();

      await dayButton("2026-12-03").click();
      const move = holdAction(vi.mocked(changeSpellAction));
      const submit = dialog.getByRole(
        ...named("button", DATES_COPY.dialog.save),
      );
      await submit.click();

      await expect(move.called).resolves.toStrictEqual([
        {
          questId: GRIMOIRE_ID,
          listId: IDEAS.id,
          change: {
            kind: "move",
            id: ABSTRACT.id,
            destination: DEADLINES.id,
            destinationGrimoire: GRIMOIRE_ID,
            day: "2026-12-03",
          },
        },
      ]);

      await expect.element(submit).toHaveAttribute("aria-busy", "true");
      await expect.element(dialog.getByRole("status")).not.toBeInTheDocument();

      move.answer({ kind: "saved" });

      await expect.element(dialog).not.toBeInTheDocument();
      await expect
        .element(
          page.getByRole(...named("button", SITE_COPY.closeNotification)),
        )
        .not.toBeInTheDocument();
      await expect
        .element(page.getByRole(...named("button", PASSAGES_COPY.undo)))
        .not.toBeInTheDocument();
    });
  });
});
