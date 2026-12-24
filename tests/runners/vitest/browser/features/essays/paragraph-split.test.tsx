import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { saveParagraphAction } from "@/actions/features/essays/essay-actions.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

const CITATION = crypto.randomUUID();
const current: ParagraphView = {
  id: sampleNodeId(),
  section: "Floods",
  text: `One. Two ${citationMarker(CITATION)} three. Four.`,
  version: 0,
  citations: [
    {
      id: CITATION,
      text: "Barry",
      defaultText: "Barry",
      ownText: null,
      entry: [],
      href: null,
      referenceId: null,
    },
  ],
};

// Places the caret before the first occurrence of text in the field.
function caretBefore(field: Element, text: string): void {
  const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node instanceof Text && node.data.includes(text)) {
      document.getSelection()?.collapse(node, node.data.indexOf(text));
      return;
    }
  }
  requireTestCondition(false, `The field has no ${text}`);
}

describe("paragraph split", () => {
  test("blank lines typed into a paragraph split it with its parts in order", async () => {
    await render(
      <ParagraphEditor
        address={{
          grimoireId: sampleGrimoireId(),
          essayId: samplePassageId(),
        }}
        title="Rivers Remembered"
        target={{ id: current.id }}
        view={{
          paragraphs: [current],
          current,
          index: 0,
          section: current.section,
          sectionId: null,
          sections: [],
          canJoin: false,
          collections: [],
        }}
      />,
    );
    const field = page.getByRole(...named("textbox", COPY.paragraphText));
    field.element().focus();
    caretBefore(field.element(), " Two");
    await userEvent.keyboard("{Enter}{Enter}");
    caretBefore(field.element(), " Four.");
    await userEvent.keyboard("{Enter}{Enter}");
    const save = holdAction(vi.mocked(saveParagraphAction));
    await page.getByRole(...named("button", COPY.save)).click();

    await expect(save.called).resolves.toMatchObject([
      {
        change: {
          text: `One.\n\n Two ${citationMarker(CITATION)} three.\n\n Four.`,
        },
      },
    ]);
  });
});
