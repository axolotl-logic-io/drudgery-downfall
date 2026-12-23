import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import { EssayPage } from "@/components/features/essays/essay-page.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import { NODE_ID, type OutlineNode } from "@/domain/features/essays/outline.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { holdAction } from "../../support/hold-action-test-kit.ts";
import { grimoireIdFixture, userIdFixture } from "../../support/id-fixtures.ts";
import { named } from "../../support/stable/named.ts";

vi.mock(import("next/navigation"), () => import("./router-test-kit.ts"));

const GRIMOIRE = grimoireIdFixture();
const VIEWER = userIdFixture();
const ESSAY = PASSAGE_ID.parse(crypto.randomUUID());
const INTRO: OutlineNode = {
  id: NODE_ID.parse(crypto.randomUUID()),
  kind: "section",
  parentId: null,
  name: "Introduction",
};
const FLOODS: OutlineNode = {
  id: NODE_ID.parse(crypto.randomUUID()),
  kind: "section",
  parentId: null,
  name: "Floods",
};
const FIRST: OutlineNode = {
  id: NODE_ID.parse(crypto.randomUUID()),
  kind: "paragraph",
  parentId: INTRO.id,
  content: "Marks on the wall.",
};
const SECOND: OutlineNode = {
  id: NODE_ID.parse(crypto.randomUUID()),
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
      address={{ questId: GRIMOIRE, essayId: ESSAY }}
      viewer={VIEWER}
      outline={{ nodes, lastEdited: SECOND.id, wordGoal: null }}
    />
  );
}

describe("essay outline", () => {
  test("use_case_outline_essay", {
    tags: ["feedback-recovery"],
  }, async () => {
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
    await expect
      .element(outline.getByText("2 ¶", { exact: true }))
      .toBeVisible();
    await expect
      .element(outline.getByText("0 ¶", { exact: true }))
      .toBeVisible();

    const firstParagraph = outline
      .getByRole("listitem")
      .filter({ hasText: FIRST.content });

    await expect
      .element(firstParagraph.getByText("4", { exact: true }))
      .toBeVisible();

    const handle = page.getByRole(
      ...named("button", REORDER_COPY.reorder(SECOND.content)),
    );
    handle.element().focus();
    await userEvent.keyboard("{ArrowUp}");
    await move.called;

    await expect.element(outline).toMatchTextContent(MAPS_FIRST);

    move.answer({ kind: "destination" });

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
    refused.answer({ kind: "destination" });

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
});
