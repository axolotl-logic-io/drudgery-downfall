import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { pasteText } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
  sampleZoteroReferenceId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import { saveParagraphAction } from "@/actions/features/essays/essay-actions.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import { CITATION_TEXT_MAX } from "@/constants/features/essays/essays.ts";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type {
  CitationCollection,
  CitationReference,
} from "@/domain/features/essays/citation.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

const BARRY: CitationReference = {
  id: sampleZoteroReferenceId(),
  work: "1:42",
  entry: [
    { text: "Barry, John M. ", italic: false },
    { text: "Rising Tide.", italic: true },
  ],
  defaultText: "Barry",
  href: "https://www.zotero.org/example/items/RISING",
  buried: false,
};
const BURIED: CitationReference = {
  ...BARRY,
  id: sampleZoteroReferenceId(),
  work: "1:43",
  defaultText: "K. Barry",
  entry: [{ text: "Barry, Kathleen. Levee Camps.", italic: false }],
  buried: true,
};
const COLLECTIONS: readonly CitationCollection[] = [
  {
    id: samplePassageId(),
    name: "Flood sources",
    references: [BARRY, BURIED],
  },
  {
    id: samplePassageId(),
    name: "History",
    references: [{ ...BARRY, id: sampleZoteroReferenceId() }],
  },
];
const GRIMOIRE = sampleGrimoireId();
const ESSAY = samplePassageId();
const PROSE = "The water rose.";
const PARAGRAPH: ParagraphView = {
  id: sampleNodeId(),
  section: "Floods",
  text: PROSE,
  version: 0,
  citations: [],
};

function editor(
  current: ParagraphView,
  collections = COLLECTIONS,
): JSX.Element {
  return (
    <ParagraphEditor
      address={{ grimoireId: GRIMOIRE, essayId: ESSAY }}
      title="Floods and memory"
      target={{ id: current.id }}
      view={{
        paragraphs: [current],
        current,
        index: 0,
        section: current.section,
        sectionId: null,
        sections: [],
        canJoin: false,
        collections,
      }}
    />
  );
}

describe("the citation picker", () => {
  const picker = page.getByRole(...named("dialog", COPY.citationPicker));
  const cite = page.getByRole(...named("button", COPY.cite));

  test("offers the buried references when nothing else is left to cite", async () => {
    await render(
      editor(PARAGRAPH, [
        { id: samplePassageId(), name: "Flood sources", references: [BURIED] },
      ]),
    );
    await cite.click();

    await expect
      .element(picker.getByText("1 buried reference", { exact: true }))
      .toBeVisible();

    await picker.getByRole(...named("button", COPY.showBuried)).click();

    await expect
      .element(picker.getByRole(...named("button", containing("Levee Camps"))))
      .toBeVisible();
  });

  test("has its status region before a search finds nothing, so a screen reader hears it", async () => {
    await render(editor(PARAGRAPH));
    await cite.click();
    const status = picker.getByRole("status");

    await expect.element(status).toBeInTheDocument();
    await expect.element(status).toBeEmptyDOMElement();

    const region = status.element();
    await picker
      .getByRole(...named("searchbox", COPY.citationSearch))
      .fill("Beloved");

    await expect.element(status).toHaveTextContent(COPY.noMatchingReferences);
    expect(status.element()).toBe(region);
  });
});

describe("essay citations", () => {
  test("a work chosen from the search is cited at the cursor, and Backspace removes the citation", async () => {
    const rendered = await render(editor(PARAGRAPH, []));
    const cite = page.getByRole(...named("button", COPY.cite));
    const picker = page.getByRole(...named("dialog", COPY.citationPicker));
    await cite.click();

    await expect
      .element(picker.getByText(COPY.noCitationCollections))
      .toBeVisible();

    await rendered.unmount();

    const text = `${PROSE} Towns waited.`;
    await render(editor({ ...PARAGRAPH, text }));
    const fiveWords = page.getByText("5 words");

    await expect.element(fiveWords).toBeVisible();

    const field = page.getByRole(...named("textbox", COPY.paragraphText));
    field.element().focus();
    const prose = field.element().firstChild;
    requireTestCondition(
      prose instanceof Text,
      "The paragraph has no prose to place the cursor in",
    );
    document.getSelection()?.collapse(prose, PROSE.length);
    await cite.click();
    const search = picker.getByRole(...named("searchbox", COPY.citationSearch));
    const work = picker.getByRole(
      ...named("button", containing("Rising Tide")),
    );
    const buried = picker.getByRole(
      ...named("button", containing("Levee Camps")),
    );

    await expect.element(search).toHaveFocus();
    await expect.element(work).toBeVisible();
    await expect.element(buried).not.toBeInTheDocument();

    await search.fill("barry");

    await expect
      .element(picker.getByText("1 buried reference matches"))
      .toBeVisible();

    await userEvent.keyboard("{Escape}");

    await expect.element(picker).toBeVisible();
    await expect.element(search).toHaveValue("");

    await search.fill("barry");

    await picker.getByRole(...named("button", COPY.showBuried)).click();

    await expect.element(buried).toBeVisible();

    await work.click();

    const chip = field.getByRole(
      ...named("button", COPY.citationName("Barry")),
    );

    await expect.element(chip).toBeVisible();
    await expect.element(fiveWords).toBeVisible();
    await expect
      .element(field)
      .toHaveTextContent(`${PROSE}[Barry] Towns waited.`);
    await expect.element(field).toHaveFocus();

    await userEvent.keyboard("{Backspace}");

    await expect.element(chip).not.toBeInTheDocument();
    await expect.element(field).toHaveTextContent(text);

    pasteText(field, " Plain paste.", "<strong>Rich paste.</strong>");

    await expect.element(page.getByText("7 words")).toBeVisible();
    await expect
      .element(field)
      .toHaveTextContent(`${PROSE} Plain paste. Towns waited.`);
    await expect
      .element(field.getByText("Rich paste."))
      .not.toBeInTheDocument();
  });

  test("a citation's text can be changed and put back, and a citation no longer in Zotero can be replaced and removed", async () => {
    const id = crypto.randomUUID();
    const original = {
      id,
      text: "Barry",
      defaultText: "Barry",
      ownText: null,
      entry: BARRY.entry,
      href: BARRY.href,
      referenceId: BARRY.id,
    };
    const cited = {
      ...PARAGRAPH,
      text: `${PROSE} ${citationMarker(id)}`,
      citations: [original],
    };
    const rendered = await render(editor(cited));
    const sheet = page.getByRole(...named("dialog", COPY.citation));
    const ownText = sheet.getByRole(...named("textbox", COPY.citationText));
    const done = sheet.getByRole(...named("button", COPY.citationDone));
    const chip = page.getByRole(...named("button", COPY.citationName("Barry")));
    chip.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(ownText).toHaveFocus();

    await expect
      .element(ownText)
      .toHaveAttribute("maxlength", `${CITATION_TEXT_MAX}`);

    // A line separator passes through an input, which drops other line breaks.
    await ownText.fill("Barry\u2028112");
    await done.click();

    await expect
      .element(sheet.getByRole("alert"))
      .toHaveTextContent(COPY.citationLength);

    await ownText.fill("Dropped");
    await sheet.getByRole(...named("button", COPY.cancel)).click();

    await expect.element(sheet).not.toBeInTheDocument();
    await expect.element(chip).toBeVisible();

    await chip.click();
    await ownText.fill("Barry 112");
    await done.click();
    const custom = page.getByRole(
      ...named("button", COPY.citationName("Barry 112")),
    );

    await expect.element(custom).toHaveFocus();

    const action = holdAction(vi.mocked(saveParagraphAction));
    await page.getByRole(...named("button", COPY.save)).click();

    await expect(action.called).resolves.toMatchObject([
      { change: { citations: [{ id, ownText: "Barry 112" }] } },
    ]);

    const current = {
      ...cited,
      version: 1,
      citations: [{ ...original, text: "Barry 112", ownText: "Barry 112" }],
    };
    action.answer({
      kind: "saved",
      current,
      previous: undefined,
      next: undefined,
    });

    await expect.element(page.getByText(COPY.paragraphSaved)).toBeVisible();

    await custom.click();
    await ownText.fill("");
    await done.click();

    await expect.element(chip).toBeVisible();

    await rendered.unmount();

    await render(
      editor({
        ...current,
        citations: current.citations.map((citation) => ({
          ...citation,
          referenceId: null,
        })),
      }),
    );
    const missing = page.getByRole(
      ...named(
        "button",
        COPY.missingCitationName(COPY.citationName("Barry 112")),
      ),
    );

    await expect
      .element(missing)
      .toHaveTextContent("[Barry 112] · no longer in Zotero");

    await missing.click();

    await expect.element(sheet.getByText(COPY.noLongerInZotero)).toBeVisible();

    await sheet.getByRole(...named("button", COPY.replaceCitation)).click();
    const picker = page.getByRole(...named("dialog", COPY.citationPicker));
    await picker
      .getByRole(...named("button", containing("Rising Tide")))
      .click();

    await expect.element(chip).toBeVisible();

    await chip.click();
    await sheet.getByRole(...named("button", COPY.remove)).click();

    await expect.element(chip).not.toBeInTheDocument();
  });
});
