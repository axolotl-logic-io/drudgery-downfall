import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { saveParagraphAction } from "@/actions/features/essays/essay-actions.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import { citationMarker } from "@/shared/features/essays/citation-marker.ts";
import { paragraphEditor } from "./paragraph-editor-test-kit.tsx";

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
    await render(paragraphEditor(current));
    const field = page.getByRole(...named("textbox", t("essay.paragraphText")));
    field.element().focus();
    caretBefore(field.element(), " Two");
    await userEvent.keyboard("{Enter}{Enter}");
    caretBefore(field.element(), " Four.");
    await userEvent.keyboard("{Enter}{Enter}");
    const save = holdAction(vi.mocked(saveParagraphAction));
    await page.getByRole(...named("button", t("essay.save"))).click();

    await expect(save.called).resolves.toMatchObject([
      {
        change: {
          text: `One.\n\n Two ${citationMarker(CITATION)} three.\n\n Four.`,
        },
      },
    ]);
  });
});
