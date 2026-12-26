import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { retype } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
  sampleUserId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import { EssayPage } from "@/client/features/essays/essay-page.tsx";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";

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
    const view = await renderInSite(shown());
    const intro = page.getByRole(...named("button", INTRO.name));
    const outline = page.getByRole(...named("list", t("essay.outline")));
    await intro.click();

    await expect.element(outline).not.toHaveTextContent(FIRST.content);

    await view.unmount();
    const reopened = await renderInSite(shown());

    await expect.element(intro).toHaveAttribute("aria-expanded", "false");

    await intro.click();

    await expect.element(outline).toMatchTextContent(MARKS_FIRST);
    await expect
      .element(page.getByText(t("essay.lastEdited")))
      .toBeInTheDocument();
    await expect
      .element(outline.getByText(t("essay.sectionCount", { count: 2 })))
      .toBeVisible();
    await expect
      .element(outline.getByText(t("essay.sectionCount", { count: 0 })))
      .toBeVisible();

    const firstParagraph = outline
      .getByRole("listitem")
      .filter({ hasText: FIRST.content });

    await expect.element(firstParagraph.getByText("4")).toBeVisible();

    const handle = page.getByRole(
      ...named("button", t("reorder.reorder", { text: SECOND.content })),
    );
    handle.element().focus();
    await userEvent.keyboard("{ArrowUp}");
    await move.called;

    await expect.element(outline).toMatchTextContent(MAPS_FIRST);

    move.answer({
      kind: "problem",
      text: t("essay.destinationMissing"),
    });

    await expect
      .element(page.getByRole("alert"))
      .toMatchTextContent(t("essay.destinationMissing"));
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
      text: t("essay.destinationMissing"),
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
      .toMatchTextContent(t("essay.destinationMissing"));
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

    await expect.element(page.getByText(t("essay.moved"))).toBeInTheDocument();
    await expect.element(floods).toHaveAttribute("aria-expanded", "true");
    await expect.element(outline).toMatchTextContent(FLOODS_FIRST);
    await expect.element(handle).toHaveFocus();
  });

  test("a section folded while a move saves stays folded", async () => {
    const move = holdAction(vi.mocked(changeOutlineAction));
    await renderInSite(shown());
    const floods = page.getByRole(...named("button", FLOODS.name));
    page
      .getByRole(
        ...named("button", t("reorder.reorder", { text: SECOND.content })),
      )
      .element()
      .focus();
    await userEvent.keyboard("{ArrowUp}");
    await move.called;
    await floods.click();

    await expect.element(floods).toHaveAttribute("aria-expanded", "false");

    move.answer({ kind: "saved" });

    await expect.element(page.getByText(t("essay.moved"))).toBeInTheDocument();
    await expect.element(floods).toHaveAttribute("aria-expanded", "false");
  });

  test.for([
    { choice: FLOODS.name, parentId: FLOODS.id },
    { choice: t("essay.noSection"), parentId: null },
  ])(
    "the move dialog moves a paragraph to $choice",
    async ({ choice, parentId }) => {
      const move = holdAction(vi.mocked(changeOutlineAction));
      await renderInSite(shown());
      await page
        .getByRole(
          ...named("button", t("essay.actions", { node: FIRST.content })),
        )
        .click();
      await page.getByRole(...named("menuitem", t("essay.moveTo"))).click();
      const dialog = page.getByRole(...named("dialog", t("essay.moveTo")));
      await dialog
        .getByRole(...named("combobox", t("essay.destination")))
        .click();
      await page.getByRole(...named("option", choice)).click();
      await dialog.getByRole(...named("button", t("essay.save"))).click();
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
    await renderInSite(shown());
    await page.getByRole(...named("button", t("essay.section"))).click();
    const dialog = page.getByRole(...named("dialog", t("essay.addSection")));
    const name = dialog.getByRole(...named("textbox", t("essay.sectionName")));

    await name.fill(" ");
    await dialog.getByRole(...named("button", t("essay.save"))).click();

    await expect
      .element(name)
      .toHaveAccessibleDescription(
        `${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })} ${t("essay.sectionNameProblem", { problem: "missing", max: PASSAGE_WORD_MAX })}`,
      );
    await expect.element(name).toHaveFocus();

    const long = "f".repeat(PASSAGE_WORD_MAX + 1);
    await retype(name, long);
    await dialog.getByRole(...named("button", t("essay.save"))).click();

    await expect
      .element(name)
      .toHaveAccessibleDescription(
        `${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })} ${t("essay.sectionNameProblem", { problem: "tooLong", max: PASSAGE_WORD_MAX })}`,
      );
    await expect.element(name).toHaveValue(long);
    await expect.element(name).toHaveFocus();
    expect(change).not.toHaveBeenCalled();

    await dialog.getByRole(...named("button", t("essay.cancel"))).click();

    await expect.element(dialog).not.toBeInTheDocument();
  });

  test("a section that was added says so", async () => {
    const add = holdAction(vi.mocked(changeOutlineAction));
    await renderInSite(shown());
    await page.getByRole(...named("button", t("essay.section"))).click();
    const dialog = page.getByRole(...named("dialog", t("essay.addSection")));
    await dialog
      .getByRole(...named("textbox", t("essay.sectionName")))
      .fill("Levees");
    await dialog.getByRole(...named("button", t("essay.save"))).click();
    await add.called;

    await expect
      .element(dialog.getByRole(...named("button", t("essay.cancel"))))
      .toBeDisabled();

    add.answer({ kind: "saved" });

    await expect
      .element(page.getByText(t("essay.sectionAdded")))
      .toBeInTheDocument();
  });
});
