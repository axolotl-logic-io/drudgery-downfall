// What cut, paste, drag and undo do to a paragraph's text and its citations.

import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  pasteText,
  settled,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
  sampleZoteroReferenceId,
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

const ADDRESS = {
  grimoireId: sampleGrimoireId(),
  essayId: samplePassageId(),
};
const CITATION = crypto.randomUUID();
const MARKER: string = citationMarker(CITATION);
const PARAGRAPH: ParagraphView = {
  id: sampleNodeId(),
  section: null,
  text: `The levee ${MARKER} broke. Towns waited.`,
  version: 0,
  citations: [
    {
      id: CITATION,
      text: "Barry",
      defaultText: "Barry",
      ownText: null,
      entry: [{ text: "Barry, John M. Rising Tide.", italic: false }],
      href: null,
      referenceId: sampleZoteroReferenceId(),
    },
  ],
};

const field = page.getByRole(...named("textbox", COPY.paragraphText));
const chip = field.getByRole(...named("button", COPY.citationName("Barry")));

function editor(): JSX.Element {
  return (
    <ParagraphEditor
      address={ADDRESS}
      title="Floods and memory"
      target={{ id: PARAGRAPH.id }}
      view={{
        paragraphs: [PARAGRAPH],
        current: PARAGRAPH,
        index: 0,
        section: null,
        sectionId: null,
        sections: [],
        canJoin: false,
        collections: [],
      }}
    />
  );
}

function rangeOf(word: string): Range {
  const text = Array.from(field.element().childNodes)
    .filter((child) => child instanceof Text)
    .find(({ data }) => data.includes(word));
  requireTestCondition(text !== undefined, `The text has no “${word}”`);
  const range = document.createRange();
  range.setStart(text, text.data.indexOf(word));
  range.setEnd(text, range.startOffset + word.length);
  return range;
}

function select(first: string, last: string): Selection {
  const selection = document.getSelection();
  requireTestCondition(selection !== null, "The page has no selection");
  const from = rangeOf(first);
  const to = rangeOf(last);
  selection.setBaseAndExtent(
    from.startContainer,
    from.startOffset,
    to.endContainer,
    to.endOffset,
  );
  return selection;
}

// Drags the selection to the start of a word, with the events that a mouse
// sends. On macOS, Chromium starts a real drag only after a pause.
async function drag(selection: Selection, to: string): Promise<void> {
  await settled();
  const dataTransfer = new DataTransfer();
  dataTransfer.setData("text/plain", selection.toString());
  const [place] = rangeOf(to).getClientRects();
  requireTestCondition(place !== undefined, `“${to}” isn't on the page`);
  for (const type of ["dragstart", "drop", "dragend"]) {
    field.element().dispatchEvent(
      new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: place.x,
        clientY: place.y,
        dataTransfer,
      }),
    );
  }
}

async function saveText(): Promise<unknown> {
  const action = holdAction(vi.mocked(saveParagraphAction));
  await page.getByRole(...named("button", COPY.save)).click();
  const [request] = await action.called;
  return request;
}

describe("editing a paragraph with a citation", () => {
  test("a citation that is cut and pasted stays a citation", async () => {
    await render(editor());

    await expect.element(chip).toBeVisible();

    select("levee", "broke");
    await userEvent.cut();

    await expect.element(chip).not.toBeInTheDocument();
    await expect.element(field).toHaveTextContent("The . Towns waited.");

    select("Towns", "Towns").collapseToStart();
    await userEvent.paste();

    await expect.element(chip).toBeVisible();
    await expect(saveText()).resolves.toMatchObject({
      change: { text: `The . levee ${MARKER} brokeTowns waited.` },
    });
  });

  test("a second paste of a cut citation is its text", async () => {
    await render(editor());

    await expect.element(chip).toBeVisible();

    select("levee", "broke");
    await userEvent.cut();
    await userEvent.paste();
    await userEvent.paste();

    await expect(saveText()).resolves.toMatchObject({
      change: {
        text: `The levee ${MARKER} brokelevee [Barry] broke. Towns waited.`,
      },
    });
  });

  test("a drag moves a citation with the text around it", async () => {
    await render(editor());

    await expect.element(chip).toBeVisible();

    await drag(select("levee", "broke"), "waited");

    await expect(saveText()).resolves.toMatchObject({
      change: { text: `The . Towns levee ${MARKER} brokewaited.` },
    });
  });

  test("a drag that ends on the dragged text changes nothing", async () => {
    await render(editor());

    await expect.element(chip).toBeVisible();

    await drag(select("broke", "waited"), "Towns");

    await expect
      .element(field)
      .toHaveTextContent("The levee [Barry] broke. Towns waited.");
  });

  test("a paste keeps its line breaks, spaces and markup characters", async () => {
    const pasted = " One  two.\n\nThree <b>four</b> &amp; five.\n  Six. ";
    await render(editor());

    await expect.element(chip).toBeVisible();

    select("Towns", "Towns");
    pasteText(field, pasted, "<strong>bank</strong>");

    await expect(saveText()).resolves.toMatchObject({
      change: { text: `The levee ${MARKER} broke. ${pasted} waited.` },
    });
  });

  test("undo takes back a paste and nothing else", async () => {
    await render(editor());

    await expect.element(field).toHaveFocus();

    await userEvent.keyboard(" Fields dried.");
    select("levee", "levee");
    pasteText(field, "bank", "<strong>bank</strong>");

    await expect
      .element(field)
      .toHaveTextContent("The bank [Barry] broke. Towns waited. Fields dried.");

    document.execCommand("undo");

    await expect
      .element(field)
      .toHaveTextContent(
        "The levee [Barry] broke. Towns waited. Fields dried.",
      );
  });
});
