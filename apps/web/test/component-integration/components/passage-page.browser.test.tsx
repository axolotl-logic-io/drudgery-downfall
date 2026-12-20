import { savedWithHistory } from "../passages/saved-passage-change.ts";
// "use_case_grimoire_passages" in use-cases/passages.md, in the browser: a list's
// page searches and adds its items from one box, reorders items with the
// keyboard, shows done items under Done and keeps its settings in a dialog
// behind a gear.
// What each change saves is the server tests'.

import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeSpellAction } from "@/actions/passages/spell-actions.ts";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { REORDER_COPY } from "@/shared/presentation/copy/reorder.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { holdAction } from "../../support/hold-action-test-kit.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { tabForward } from "../../support/stable/browser.ts";
import { named } from "../../support/stable/named.ts";

const GRIMOIRE_ID = grimoireIdFixture();
const TASKS: Passage = {
  id: PASSAGE_ID.parse(crypto.randomUUID()),
  position: 0,
  name: "Tasks",
  type: "task",
  version: 3,
};
const ERRANDS: Passage = {
  id: PASSAGE_ID.parse(crypto.randomUUID()),
  position: 1,
  name: "Errands",
  type: "task",
  version: 1,
};
const PASSPORT = "Renew the passport";
const DENTIST = "Book the dentist";
const INK = "Order printer ink";

function task(
  text: string,
  taskNumber: number,
  more: Partial<Spell> = {},
): Spell {
  return {
    id: SPELL_ID.parse(crypto.randomUUID()),
    text,
    taskNumber,
    checkedOff: false,
    recurring: false,
    day: null,
    cadence: "daily",
    createdAt: new Date("2026-11-10T08:00:00Z"),
    ...more,
  };
}

// Renewing the passport and booking the dentist are open; the ink is done.
const ITEMS = [PASSPORT, DENTIST, INK].map((text, index) =>
  task(text, index + 1, { checkedOff: text === INK }),
);

function shownPassage(contents: readonly Spell[]): JSX.Element {
  return (
    <EditablePassage
      view="page"
      questId={GRIMOIRE_ID}
      list={TASKS}
      contents={contents}
      moveGrimoires={[
        {
          id: GRIMOIRE_ID,
          name: "Travel",
          active: true,
          sharing: { kind: "private" },
          nextTaskNumber: 4,
          today: "2026-12-01",
          passages: [ERRANDS],
        },
      ]}
      tallies={undefined}
      today={undefined}
    />
  );
}

async function renderPage(): Promise<void> {
  await render(shownPassage(ITEMS));
}

function rowId(text: string): Spell["id"] {
  const item = ITEMS.find((each) => each.text === text);
  if (item === undefined) {
    throw new Error(`No fixture for ${text}`);
  }
  return item.id;
}

function searchBox(): ReturnType<typeof page.getByRole> {
  return page.getByRole(
    ...named("searchbox", PASSAGE_PAGE_COPY.searchIn(TASKS.type, TASKS.name)),
  );
}

function row(text: string): ReturnType<typeof page.getByRole> {
  return page.getByRole("listitem").filter({ hasText: text });
}

describe("use_case_grimoire_passages", () => {
  test("the page names the list and shows done tasks under Done, open", async () => {
    await renderPage();

    await expect
      .element(page.getByRole(...named("heading", TASKS.name)))
      .toBeVisible();
    await expect
      .element(page.getByRole(...named("heading", `${PASSAGES_COPY.done} 1`)))
      .toBeVisible();

    const done = page.getByRole(...named("list", PASSAGES_COPY.done));

    await expect.element(done.getByText(INK)).toBeVisible();
  });

  test("arrow keys reorder a list item and leave focus on its handle", {
    tags: ["keyboard-focus"],
  }, async () => {
    const place = holdAction(vi.mocked(changeSpellAction));
    const view = await render(shownPassage(ITEMS));
    const handle = page.getByRole(
      ...named("button", REORDER_COPY.reorder(PASSPORT)),
    );
    const tasks = page.getByRole(...named("list", TASKS.name));
    row(PASSPORT).getByRole("checkbox").element().focus();
    await tabForward();
    await tabForward();

    await expect.element(handle).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");

    const ordered = [DENTIST, PASSPORT, INK].flatMap((text) =>
      ITEMS.filter((item) => item.text === text),
    );
    const announcement = page.getByText(REORDER_COPY.reordered);

    await expect(place.called).resolves.toStrictEqual([
      {
        questId: GRIMOIRE_ID,
        listId: TASKS.id,
        change: { kind: "place", id: rowId(PASSPORT), before: undefined },
      },
    ]);

    await view.rerender(shownPassage(ordered));
    place.answer({ kind: "saved" });

    await expect.element(announcement).toBeInTheDocument();
    await expect
      .element(page.getByRole(...named("button", SITE_COPY.closeNotification)))
      .not.toBeInTheDocument();
    await expect
      .poll(() =>
        tasks
          .getByRole("listitem")
          .elements()
          .map((item) => item.textContent),
      )
      .toStrictEqual([
        expect.stringContaining(DENTIST),
        expect.stringContaining(PASSPORT),
      ]);
    await expect
      .element(
        tasks.getByRole(...named("button", REORDER_COPY.reorder(DENTIST))),
      )
      .toBeVisible();
    await expect.element(handle).toHaveFocus();
  });

  test("adds the text as a new task on Enter and empties the box", async () => {
    const add = holdAction(vi.mocked(changeSpellAction));
    await renderPage();
    await searchBox().fill("Call the bank");
    await userEvent.keyboard("{Enter}");

    await expect(add.called).resolves.toStrictEqual([
      {
        questId: GRIMOIRE_ID,
        listId: TASKS.id,
        change: { kind: "add", text: "Call the bank" },
      },
    ]);
    expect(changeSpellAction).toHaveBeenCalledTimes(1);

    add.answer(savedWithHistory(GRIMOIRE_ID, TASKS.id, TASKS.version + 1));

    await expect.element(searchBox()).toHaveValue("");
    await expect
      .element(
        page.getByText(PASSAGE_PAGE_COPY.added("Call the bank", TASKS.name)),
      )
      .toBeVisible();
  });
});
