// "use_case_pin_grimoires" in use-cases/library-and-grimoires.md, in the
// browser: a Library card lists every spell its passage's pinned card shows,
// and a check-off there keeps keyboard focus on a task's checkbox.

import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeSpellAction } from "@/actions/passages/spell-actions.ts";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import { NO_MOVE_GRIMOIRES } from "@/shared/domain/library/library-data.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { holdAction } from "../../support/hold-action-test-kit.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { named } from "../../support/stable/named.ts";
import { savedWithHistory } from "../passages/saved-passage-change.ts";

const GRIMOIRE_ID = grimoireIdFixture();
const GRIMOIRE_NAME = "Travel";
const TASKS: Passage = {
  id: PASSAGE_ID.parse(crypto.randomUUID()),
  position: 0,
  name: "Tasks",
  type: "task",
  version: 3,
};

function task(text: string, more: Partial<Spell> = {}): Spell {
  return {
    id: SPELL_ID.parse(crypto.randomUUID()),
    text,
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    day: null,
    cadence: "daily",
    createdAt: new Date("2026-11-10T08:00:00Z"),
    ...more,
  };
}

const WATER = task("Water the plants", { recurring: true, checkedOff: true });
const PASSPORT = task("Renew the passport");
const DENTIST = task("Book the dentist");
const STRETCH = task("Stretch for ten minutes", { recurring: true });
const MAPS = task("Download the offline maps");
const BAGS = task("Weigh the bags");
const INK = task("Order printer ink", { checkedOff: true });
const SPELLS: readonly Spell[] = [
  WATER,
  PASSPORT,
  DENTIST,
  STRETCH,
  MAPS,
  BAGS,
  INK,
];

async function renderCard(): Promise<void> {
  await render(
    <EditablePassage
      view="library"
      label={LIBRARY_COPY.passageIn(TASKS.name, GRIMOIRE_NAME)}
      questId={GRIMOIRE_ID}
      list={TASKS}
      contents={SPELLS}
      moveGrimoires={NO_MOVE_GRIMOIRES}
    />,
  );
}

function card(): ReturnType<typeof page.getByRole> {
  return page.getByRole(
    ...named("region", LIBRARY_COPY.passageIn(TASKS.name, GRIMOIRE_NAME)),
  );
}

function checkboxOf({ text }: Spell): ReturnType<typeof page.getByRole> {
  return card()
    .getByRole("listitem")
    .filter({ hasText: text })
    .getByRole("checkbox");
}

describe("use_case_pin_grimoires: a Library card's passage", () => {
  test("lists every open task and checked-off recurring task, past the first few", async () => {
    await renderCard();

    await expect.element(checkboxOf(BAGS)).toBeVisible();
    await expect.element(checkboxOf(WATER)).toBeChecked();
    await expect.element(card().getByText(INK.text)).not.toBeInTheDocument();
    expect(card().getByRole("checkbox").elements()).toHaveLength(
      SPELLS.length - 1,
    );
  });

  test("keeps focus on a recurring task's checkbox while its check-off saves", {
    tags: ["keyboard-focus"],
  }, async () => {
    const check = holdAction(vi.mocked(changeSpellAction));
    await renderCard();
    checkboxOf(STRETCH).element().focus();

    await userEvent.keyboard(" ");

    await expect(check.called).resolves.toStrictEqual([
      {
        questId: GRIMOIRE_ID,
        listId: TASKS.id,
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

    expect(changeSpellAction).toHaveBeenCalledExactlyOnceWith({
      questId: GRIMOIRE_ID,
      listId: TASKS.id,
      change: { kind: "check", id: STRETCH.id, checkedOff: true },
    });

    check.answer(savedWithHistory(GRIMOIRE_ID, TASKS.id, TASKS.version + 1));
  });

  test("moves focus to the next task's checkbox when a one-off task leaves", {
    tags: ["keyboard-focus"],
  }, async () => {
    const check = holdAction(vi.mocked(changeSpellAction));
    await renderCard();
    checkboxOf(PASSPORT).element().focus();

    await userEvent.keyboard(" ");

    await expect(check.called).resolves.toHaveLength(1);
    await expect
      .element(card().getByText(PASSPORT.text))
      .not.toBeInTheDocument();
    await expect.element(checkboxOf(DENTIST)).toHaveFocus();

    check.answer(savedWithHistory(GRIMOIRE_ID, TASKS.id, TASKS.version + 1));
  });
});
