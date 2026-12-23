// A Zotero List passage's page in the browser: Works Cited entries, a search
// and the Filter menu, shared checkmarks, an order of the grimoire's own, and
// buried references. What each mark and sync saves is the server tests'
// (test/component-integration/zotero/zotero-marks.server.test.ts).

import type { JSX } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  changeZoteroReferenceAction,
  syncZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import { saveZoteroPassageSettingsAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import type {
  ZoteroPassage,
  ZoteroReference,
} from "@/domain/features/zotero/zotero-passage.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import {
  grimoireIdFixture,
  passageIdFixture,
} from "../../../../support/id-fixtures.ts";
import {
  LAPTOP_VIEWPORT,
  setViewport,
} from "../../../../support/stable/browser.ts";
import { named } from "../../../../support/stable/named.ts";
import {
  reference,
  zoteroPassage,
} from "../../../../support/zotero/reference-test-kit.ts";

const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;
const GRIMOIRE_ID = grimoireIdFixture();
const PASSAGE = passageIdFixture();
const AUSTEN_SECOND = /Brontë.*Austen.*Carroll/su;
// The bury tests' passage with Brontë buried.
const AUSTEN_THEN_CARROLL = /Austen.*Carroll/su;
const BRONTE_TEXT = /Brontë/u;
// The filter tests' unchecked references, in order.
const UNCHECKED = /Carroll.*Dickens/su;

const AUSTEN = reference("Austen, Jane", "Emma", { checked: true });
const BALDWIN = reference("Baldwin, James", "Giovanni's Room", {
  checked: true,
});

// The reorder and bury tests' references, none of them checked.
const UNCHECKED_AUSTEN = reference("Austen, Jane", "Emma");
const BRONTE = reference("Brontë, Charlotte", "Jane Eyre");
const CARROLL = reference("Carroll, Lewis", "Alice's Adventures in Wonderland");

const references = page.getByRole(...named("list", "Reading"));

function reading(more: Partial<ZoteroPassage> = {}): ZoteroPassage {
  const passage = zoteroPassage({
    references: [AUSTEN, BALDWIN],
    ...more,
  });
  return { ...passage, passage: { ...passage.passage, id: PASSAGE } };
}

function listed(order: readonly ZoteroReference[]): JSX.Element {
  return (
    <ZoteroPassagePage
      grimoireId={GRIMOIRE_ID}
      zotero={reading({ references: order })}
      owner={false}
    />
  );
}

async function renderPage(
  zotero: ZoteroPassage,
  isOwner: boolean,
): Promise<void> {
  await render(
    <ZoteroPassagePage
      grimoireId={GRIMOIRE_ID}
      zotero={zotero}
      owner={isOwner}
    />,
  );
}

describe("the page of a Zotero List passage", () => {
  afterEach(() => {
    vi.mocked(changeZoteroReferenceAction).mockReset();
    vi.mocked(saveZoteroPassageSettingsAction).mockReset();
    vi.mocked(syncZoteroPassageAction).mockReset();
  });

  describe("search, settings and Sync", () => {
    test("shows Works Cited entries and offers search and settings", {
      tags: ["discoverability"],
    }, async () => {
      vi.mocked(saveZoteroPassageSettingsAction).mockResolvedValue({
        saved: true,
      });
      await renderPage(reading(), true);

      await expect.element(references.getByRole("listitem")).toHaveLength(2);
      await expect.element(page.getByText(COPY.count(2))).toBeVisible();

      await userEvent.fill(page.getByRole("searchbox"), "giovanni");

      await expect.element(references.getByRole("listitem")).toHaveLength(1);

      await userEvent.fill(page.getByRole("searchbox"), "Beloved");

      // A live region, so a screen reader hears that nothing matches.
      const noMatch = page
        .getByRole("status")
        .filter({ hasText: COPY.noMatch("Beloved") });

      await expect.element(noMatch).toBeVisible();

      const gear = page.getByRole(...named("button", PASSAGES_COPY.settings));
      await userEvent.click(gear);
      const dialog = page.getByRole(...named("dialog", PASSAGES_COPY.settings));
      await userEvent.click(
        dialog.getByRole(...named("button", PASSAGES_COPY.save)),
      );

      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(gear).toHaveFocus();
      await expect
        .element(page.getByText(PASSAGES_COPY.saved))
        .toBeInTheDocument();
    });

    test("the owner syncs from the page", async () => {
      vi.mocked(syncZoteroPassageAction).mockResolvedValue({
        kind: "problem",
        text: ZOTERO_COPY.problems["zotero-unavailable"],
      });
      await renderPage(reading(), true);

      await userEvent.click(page.getByRole(...named("button", COPY.sync)));

      expect(syncZoteroPassageAction).toHaveBeenCalledWith(
        GRIMOIRE_ID,
        PASSAGE,
      );
      await expect
        .element(page.getByText(ZOTERO_COPY.problems["zotero-unavailable"]))
        .toBeVisible();
    });
  });

  describe("reordering references", () => {
    function handleOf(of: ZoteroReference): ReturnType<typeof page.getByRole> {
      return page.getByRole(
        ...named("button", REORDER_COPY.reorder(plainText(of.entry))),
      );
    }

    test("the down arrow moves a reference and leaves focus on its handle", {
      tags: ["keyboard-focus"],
    }, async () => {
      const move = holdAction(vi.mocked(changeZoteroReferenceAction));
      const view = await render(listed([UNCHECKED_AUSTEN, BRONTE, CARROLL]));
      handleOf(UNCHECKED_AUSTEN).element().focus();
      await userEvent.keyboard("{ArrowDown}");

      await expect(move.called).resolves.toStrictEqual([
        GRIMOIRE_ID,
        PASSAGE,
        { kind: "move", id: UNCHECKED_AUSTEN.id, before: CARROLL.id },
      ]);
      await expect.element(references).toMatchTextContent(AUSTEN_SECOND);
      await expect.element(handleOf(UNCHECKED_AUSTEN)).toHaveFocus();

      await view.rerender(listed([BRONTE, UNCHECKED_AUSTEN, CARROLL]));
      move.answer({ kind: "saved" });

      await expect
        .element(page.getByText(REORDER_COPY.reordered))
        .toBeInTheDocument();
      await expect.element(references).toMatchTextContent(AUSTEN_SECOND);
      await expect.element(handleOf(UNCHECKED_AUSTEN)).toHaveFocus();
    });
  });

  describe("burying references", () => {
    const buried = page.getByRole(...named("list", COPY.buried));

    function actionsOf(of: ZoteroReference): ReturnType<typeof page.getByRole> {
      return page.getByRole(
        ...named("button", COPY.actions(plainText(of.entry))),
      );
    }

    test("burying a reference focuses the next reference's actions without scrolling", {
      tags: ["keyboard-focus"],
    }, async () => {
      const bury = holdAction(vi.mocked(changeZoteroReferenceAction));
      const later = Array.from({ length: 24 }, (_, index) =>
        reference("Dickens, Charles", `Volume ${index + 1}`),
      );
      const view = await render(
        listed([UNCHECKED_AUSTEN, BRONTE, CARROLL, ...later]),
      );
      await userEvent.click(actionsOf(BRONTE));
      const passageBefore = window.scrollY;
      await userEvent.click(page.getByRole(...named("menuitem", COPY.bury)));

      await expect(bury.called).resolves.toStrictEqual([
        GRIMOIRE_ID,
        PASSAGE,
        { kind: "bury", id: BRONTE.id, buried: true },
      ]);
      await expect
        .element(page.getByText(COPY.count(2 + later.length), { exact: true }))
        .toBeVisible();
      await expect.element(references).toMatchTextContent(AUSTEN_THEN_CARROLL);
      await expect.element(references).not.toMatchTextContent(BRONTE_TEXT);
      await expect
        .element(page.getByRole(...named("heading", `${COPY.buried} 1`)))
        .toBeVisible();
      await expect.element(buried).toMatchTextContent(BRONTE_TEXT);
      await expect.element(actionsOf(CARROLL)).toHaveFocus();
      expect(window.scrollY).toBe(passageBefore);

      await view.rerender(
        listed([
          UNCHECKED_AUSTEN,
          { ...BRONTE, buried: true },
          CARROLL,
          ...later,
        ]),
      );
      bury.answer({ kind: "saved" });

      await expect.element(buried).toMatchTextContent(BRONTE_TEXT);
      await expect.element(actionsOf(CARROLL)).toHaveFocus();
      expect(window.scrollY).toBe(passageBefore);
    });
  });

  describe("filtering references", () => {
    const Filters = ZOTERO_COPY.filters;
    const filtered: readonly ZoteroReference[] = [
      AUSTEN,
      BALDWIN,
      CARROLL,
      reference("Dickens, Charles", "Bleak House"),
    ];
    const total = filtered.length;
    const filterButton = page.getByRole(...named("button", Filters.open));

    afterEach(async () => {
      await setViewport(LAPTOP_VIEWPORT);
    });

    test("the keyboard opens the menu, turns on a filter, and closes it back to the button", {
      tags: ["keyboard-focus"],
    }, async () => {
      await renderPage(reading({ references: filtered }), false);
      filterButton.element().focus();
      await userEvent.keyboard("{Enter}");
      const hideChecked = page.getByRole(
        ...named("menuitemcheckbox", Filters.hideChecked),
      );

      await expect.element(hideChecked).toHaveFocus();

      await userEvent.keyboard(" ");

      await expect.element(hideChecked).toHaveAttribute("aria-checked", "true");
      await expect.element(references).toMatchTextContent(UNCHECKED);
      await expect.element(references.getByRole("listitem")).toHaveLength(2);

      await userEvent.keyboard("{Escape}");

      await expect.element(hideChecked).not.toBeInTheDocument();
      await expect
        .element(page.getByRole(...named("button", Filters.openWith(1))))
        .toHaveFocus();
      await expect
        .element(page.getByText(Filters.hidden(total - 2, total)))
        .toBeVisible();
    });

    test("a passage that isn't checkable shows no checkmarks and no Filter button", async () => {
      await renderPage(
        reading({ references: filtered, checkable: false }),
        false,
      );

      await expect
        .element(references.getByRole("listitem"))
        .toHaveLength(total);
      await expect
        .element(references.getByRole("checkbox"))
        .not.toBeInTheDocument();
      await expect.element(filterButton).not.toBeInTheDocument();
    });
  });
});
