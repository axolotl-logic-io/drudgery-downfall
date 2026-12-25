import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { retype } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
  sampleUserId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import { EssayPage } from "@/components/features/essays/essay-page.tsx";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

const GRIMOIRE = sampleGrimoireId();
const VIEWER = sampleUserId();
const ESSAY = samplePassageId();
const INTRO: OutlineNode = {
  id: sampleNodeId(),
  kind: "section",
  parentId: null,
  name: "Introduction",
};
const FLOODS: OutlineNode = {
  id: sampleNodeId(),
  kind: "section",
  parentId: null,
  name: "Floods",
};
const FIRST: OutlineNode = {
  id: sampleNodeId(),
  kind: "paragraph",
  parentId: INTRO.id,
  content: "Marks on the wall.",
};
const SECOND: OutlineNode = {
  id: sampleNodeId(),
  kind: "paragraph",
  parentId: INTRO.id,
  content: "Maps of the river.",
};
const NODES: readonly OutlineNode[] = [INTRO, FIRST, SECOND, FLOODS];
const MARKS_FIRST = /Marks on the wall.*Maps of the river/su;
const MAPS_FIRST = /Maps of the river.*Marks on the wall/su;
const FLOODS_FIRST = /Floods.*Maps of the river/su;

function shown(nodes = NODES): JSX.Element {
  return (
    <EssayPage
      address={{ grimoireId: GRIMOIRE, essayId: ESSAY }}
      viewer={VIEWER}
      outline={{
        nodes,
        previews: {
          [FIRST.id]: "Marks on the wall.",
          [SECOND.id]: "Maps of the river.",
        },
        lastEdited: SECOND.id,
        wordGoal: null,
      }}
    />
  );
}

describe("essay outline", () => {
  test("a folded section stays folded when the essay reopens, and a refused move puts the paragraph back", async () => {
    const move = holdAction(vi.mocked(changeOutlineAction));
    const view = await render(shown());
    const intro = page.getByRole(...named("button", INTRO.name));
    const outline = page.getByRole(...named("list", ESSAY_COPY.outline));
    await intro.click();

    await expect.element(outline).not.toHaveTextContent(FIRST.content);

    await view.unmount();
    const reopened = await render(shown());

    await expect.element(intro).toHaveAttribute("aria-expanded", "false");

    await intro.click();

    await expect.element(outline).toMatchTextContent(MARKS_FIRST);
    await expect
      .element(page.getByText(ESSAY_COPY.lastEdited))
      .toBeInTheDocument();
    await expect.element(outline.getByText("2 ¶")).toBeVisible();
    await expect.element(outline.getByText("0 ¶")).toBeVisible();

    const firstParagraph = outline
      .getByRole("listitem")
      .filter({ hasText: FIRST.content });

    await expect.element(firstParagraph.getByText("4")).toBeVisible();

    const handle = page.getByRole(
      ...named("button", REORDER_COPY.reorder(SECOND.content)),
    );
    handle.element().focus();
    await userEvent.keyboard("{ArrowUp}");
    await move.called;

    await expect.element(outline).toMatchTextContent(MAPS_FIRST);

    move.answer({
      kind: "problem",
      text: ESSAY_COPY.destinationMissing,
    });

    await expect
      .element(page.getByRole("alert"))
      .toMatchTextContent(ESSAY_COPY.destinationMissing);
    await expect.element(outline).toMatchTextContent(MARKS_FIRST);
    await expect.element(handle).toHaveFocus();

    const floods = page.getByRole(...named("button", FLOODS.name));
    const dropTarget = outline
      .getByRole("listitem")
      .filter({ hasText: FLOODS.name });
    await floods.click();
    const refused = holdAction(vi.mocked(changeOutlineAction));
    await userEvent.dragAndDrop(handle, dropTarget);
    const [request] = await refused.called;
    refused.answer({
      kind: "problem",
      text: ESSAY_COPY.destinationMissing,
    });

    expect(request).toMatchObject({
      change: {
        kind: "move",
        id: SECOND.id,
        to: { parentId: FLOODS.id },
      },
    });
    await expect
      .element(page.getByRole("alert"))
      .toMatchTextContent(ESSAY_COPY.destinationMissing);
    await expect.element(floods).toHaveAttribute("aria-expanded", "false");
    await expect.element(outline).toMatchTextContent(MARKS_FIRST);
    await expect.element(handle).toHaveFocus();

    const drag = holdAction(vi.mocked(changeOutlineAction));
    await userEvent.dragAndDrop(handle, dropTarget);
    await drag.called;

    await reopened.rerender(
      shown([INTRO, FIRST, FLOODS, { ...SECOND, parentId: FLOODS.id }]),
    );
    drag.answer({ kind: "saved" });

    await expect.element(page.getByText(ESSAY_COPY.moved)).toBeInTheDocument();
    await expect.element(floods).toHaveAttribute("aria-expanded", "true");
    await expect.element(outline).toMatchTextContent(FLOODS_FIRST);
    await expect.element(handle).toHaveFocus();
  });

  test("a section folded while a move saves stays folded", async () => {
    const move = holdAction(vi.mocked(changeOutlineAction));
    await render(shown());
    const floods = page.getByRole(...named("button", FLOODS.name));
    page
      .getByRole(...named("button", REORDER_COPY.reorder(SECOND.content)))
      .element()
      .focus();
    await userEvent.keyboard("{ArrowUp}");
    await move.called;
    await floods.click();

    await expect.element(floods).toHaveAttribute("aria-expanded", "false");

    move.answer({ kind: "saved" });

    await expect.element(page.getByText(ESSAY_COPY.moved)).toBeInTheDocument();
    await expect.element(floods).toHaveAttribute("aria-expanded", "false");
  });

  test.for([
    { choice: FLOODS.name, parentId: FLOODS.id },
    { choice: ESSAY_COPY.noSection, parentId: null },
  ])(
    "the move dialog moves a paragraph to $choice",
    async ({ choice, parentId }) => {
      const move = holdAction(vi.mocked(changeOutlineAction));
      await render(shown());
      await page
        .getByRole(...named("button", ESSAY_COPY.actions(FIRST.content)))
        .click();
      await page.getByRole(...named("menuitem", ESSAY_COPY.moveTo)).click();
      const dialog = page.getByRole(...named("dialog", ESSAY_COPY.moveTo));
      await dialog
        .getByRole(...named("combobox", ESSAY_COPY.destination))
        .click();
      await page.getByRole(...named("option", choice)).click();
      await dialog.getByRole(...named("button", ESSAY_COPY.save)).click();
      const [request] = await move.called;
      move.answer({ kind: "saved" });

      expect(request).toMatchObject({
        change: { kind: "move", id: FIRST.id, to: { parentId } },
      });
      await expect.element(dialog).not.toBeInTheDocument();
    },
  );

  test("a refused section name shows on its field, and Cancel closes the dialog", async () => {
    const change = vi.mocked(changeOutlineAction);
    await render(shown());
    await page.getByRole(...named("button", ESSAY_COPY.section)).click();
    const dialog = page.getByRole(...named("dialog", ESSAY_COPY.addSection));
    const name = dialog.getByRole(...named("textbox", ESSAY_COPY.sectionName));

    await name.fill(" ");
    await dialog.getByRole(...named("button", ESSAY_COPY.save)).click();

    await expect
      .element(name)
      .toHaveAccessibleDescription(
        `${ESSAY_COPY.sectionNameHint} ${ESSAY_COPY.sectionNameProblem("missing")}`,
      );
    await expect.element(name).toHaveFocus();

    const long = "f".repeat(PASSAGE_WORD_MAX + 1);
    await retype(name, long);
    await dialog.getByRole(...named("button", ESSAY_COPY.save)).click();

    await expect
      .element(name)
      .toHaveAccessibleDescription(
        `${ESSAY_COPY.sectionNameHint} Use a shorter name, of at most 80 characters.`,
      );
    await expect.element(name).toHaveValue(long);
    await expect.element(name).toHaveFocus();
    expect(change).not.toHaveBeenCalled();

    await dialog.getByRole(...named("button", ESSAY_COPY.cancel)).click();

    await expect.element(dialog).not.toBeInTheDocument();
  });

  test("a section that was added says so", async () => {
    const add = holdAction(vi.mocked(changeOutlineAction));
    await render(shown());
    await page.getByRole(...named("button", ESSAY_COPY.section)).click();
    const dialog = page.getByRole(...named("dialog", ESSAY_COPY.addSection));
    await dialog
      .getByRole(...named("textbox", ESSAY_COPY.sectionName))
      .fill("Levees");
    await dialog.getByRole(...named("button", ESSAY_COPY.save)).click();
    await add.called;

    await expect
      .element(dialog.getByRole(...named("button", ESSAY_COPY.cancel)))
      .toBeDisabled();

    add.answer({ kind: "saved" });

    await expect
      .element(page.getByText(ESSAY_COPY.sectionAdded))
      .toBeInTheDocument();
  });
});
