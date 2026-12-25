import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { chooseOption } from "#tests/runners/vitest/browser/shared/stable/combobox.browser.ts";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { refresh } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import { paragraphEditor } from "./paragraph-editor-test-kit.tsx";

type Section = Extract<OutlineNode, { readonly kind: "section" }>;

const FLOODS: Section = {
  id: sampleNodeId(),
  kind: "section",
  parentId: null,
  name: "Floods",
};
const AFTERMATH: Section = {
  id: sampleNodeId(),
  kind: "section",
  parentId: null,
  name: "Aftermath",
};
const current: ParagraphView = {
  id: sampleNodeId(),
  section: "Floods",
  text: "The roads closed.",
  version: 0,
  citations: [],
};

// The editor as the page renders it while the paragraph is in section.
function editor(section: Section): JSX.Element {
  return paragraphEditor(
    { ...current, section: section.name },
    { sectionId: section.id, sections: [FLOODS, AFTERMATH] },
  );
}

describe("moving a paragraph from its editor", () => {
  test("the open paragraph goes to the section that the writer chooses", async () => {
    const move = holdAction(vi.mocked(changeOutlineAction));
    const { rerender } = await renderInSite(editor(FLOODS));
    const open = page.getByRole(...named("button", COPY.moveTo));
    await open.click();
    const destination = page.getByRole(...named("combobox", COPY.destination));

    await expect.element(destination).toHaveFocus();
    await expect.element(destination).toHaveValue(FLOODS.name);

    await chooseOption(destination, AFTERMATH.name);
    await page
      .getByRole(...named("dialog", COPY.moveTo))
      .getByRole(...named("button", COPY.save))
      .click();
    const [request] = await move.called;

    expect(request).toMatchObject({
      change: {
        kind: "move",
        id: current.id,
        to: { parentId: AFTERMATH.id },
      },
    });

    move.answer({ kind: "saved" });

    await expect.element(page.getByText(COPY.moved)).toBeInTheDocument();
    await expect.element(open).toHaveFocus();

    // The action's answer carries the page again, so nothing asks for it.
    expect(refresh).not.toHaveBeenCalled();

    await rerender(editor(AFTERMATH));

    await expect
      .element(page.getByRole(...named("heading", AFTERMATH.name)))
      .toBeVisible();
  });
});
