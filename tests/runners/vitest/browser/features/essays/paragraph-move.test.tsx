import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { chooseOption } from "#tests/runners/vitest/browser/shared/stable/combobox.browser.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { refresh } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

type Section = Extract<OutlineNode, { readonly kind: "section" }>;

const GRIMOIRE = sampleGrimoireId();
const ESSAY = samplePassageId();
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
  const placed = { ...current, section: section.name };
  return (
    <ParagraphEditor
      address={{ grimoireId: GRIMOIRE, essayId: ESSAY }}
      title="Rivers Remembered"
      target={{ id: current.id }}
      view={{
        paragraphs: [placed],
        current: placed,
        index: 0,
        section: section.name,
        sectionId: section.id,
        sections: [FLOODS, AFTERMATH],
        canJoin: false,
        collections: [],
      }}
    />
  );
}

describe("moving a paragraph from its editor", () => {
  test("the open paragraph goes to the section that the writer chooses", async () => {
    const move = holdAction(vi.mocked(changeOutlineAction));
    const { rerender } = await render(editor(FLOODS));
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
