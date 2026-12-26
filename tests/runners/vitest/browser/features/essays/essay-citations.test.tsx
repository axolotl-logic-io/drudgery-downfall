import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { pasteText } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleNodeId,
  samplePassageId,
  sampleZoteroReferenceId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import { saveParagraphAction } from "@/actions/features/essays/essay-actions.ts";
import type {
  CitationCollection,
  CitationReference,
} from "@/domain/features/essays/citation.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import { CITATION_TEXT_MAX } from "@/shared/constants/essays.ts";
import { citationMarker } from "@/shared/features/essays/citation-marker.ts";
import { paragraphEditor } from "./paragraph-editor-test-kit.tsx";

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
  return paragraphEditor(current, { collections });
}

describe("the citation picker", () => {
  const picker = page.getByRole(...named("dialog", t("essay.citationPicker")));
  const cite = page.getByRole(...named("button", t("essay.cite")));

  test("offers the buried references when nothing else is left to cite", async () => {
    await renderInSite(
      editor(PARAGRAPH, [
        { id: samplePassageId(), name: "Flood sources", references: [BURIED] },
      ]),
    );
    await cite.click();

    await expect
      .element(
        picker.getByText(t("essay.buriedReferences", { count: 1 }), {
          exact: true,
        }),
      )
      .toBeVisible();

    await picker.getByRole(...named("button", t("essay.showBuried"))).click();

    await expect
      .element(picker.getByRole(...named("button", containing("Levee Camps"))))
      .toBeVisible();
  });

  test("has its status region before a search finds nothing, so a screen reader hears it", async () => {
    await renderInSite(editor(PARAGRAPH));
    await cite.click();
    const status = picker.getByRole("status");

    await expect.element(status).toBeInTheDocument();
    await expect.element(status).toBeEmptyDOMElement();

    const region = status.element();
    await picker
      .getByRole(...named("searchbox", t("essay.citationSearch")))
      .fill("Beloved");

    await expect
      .element(status)
      .toHaveTextContent(t("essay.noMatchingReferences"));
    expect(status.element()).toBe(region);
  });
});

describe("essay citations", () => {
  test("a work chosen from the search is cited at the cursor, and Backspace removes the citation", async () => {
    const rendered = await renderInSite(editor(PARAGRAPH, []));
    const cite = page.getByRole(...named("button", t("essay.cite")));
    const picker = page.getByRole(
      ...named("dialog", t("essay.citationPicker")),
    );
    await cite.click();

    await expect
      .element(
        picker.getByText(
          t("essay.noCitationCollections", {
            kind: t("passages.kinds.zotero-collection"),
            button: t("grimoireOverview.allPassages.newPassage"),
          }),
        ),
      )
      .toBeVisible();

    await rendered.unmount();

    const text = `${PROSE} Towns waited.`;
    await renderInSite(editor({ ...PARAGRAPH, text }));
    const fiveWords = page.getByText(t("essay.words", { count: 5 }));

    await expect.element(fiveWords).toBeVisible();

    const field = page.getByRole(...named("textbox", t("essay.paragraphText")));
    field.element().focus();
    const prose = field.element().firstChild;
    requireTestCondition(
      prose instanceof Text,
      "The paragraph has no prose to place the cursor in",
    );
    document.getSelection()?.collapse(prose, PROSE.length);
    await cite.click();
    const search = picker.getByRole(
      ...named("searchbox", t("essay.citationSearch")),
    );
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
      .element(picker.getByText(t("essay.buriedMatches", { count: 1 })))
      .toBeVisible();

    await userEvent.keyboard("{Escape}");

    await expect.element(picker).toBeVisible();
    await expect.element(search).toHaveValue("");

    await search.fill("barry");

    await picker.getByRole(...named("button", t("essay.showBuried"))).click();

    await expect.element(buried).toBeVisible();

    await work.click();

    const chip = field.getByRole(
      ...named("button", t("essay.citationName", { text: "Barry" })),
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

    await expect
      .element(page.getByText(t("essay.words", { count: 7 })))
      .toBeVisible();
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
    const rendered = await renderInSite(editor(cited));
    const sheet = page.getByRole(...named("dialog", t("essay.citation")));
    const ownText = sheet.getByRole(
      ...named("textbox", t("essay.citationText")),
    );
    const done = sheet.getByRole(...named("button", t("essay.citationDone")));
    const chip = page.getByRole(
      ...named("button", t("essay.citationName", { text: "Barry" })),
    );
    chip.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(ownText).toHaveFocus();

    await expect
      .element(ownText)
      .toHaveAttribute("maxlength", `${CITATION_TEXT_MAX}`);

    await ownText.fill("Barry\u2028112");
    await done.click();

    await expect
      .element(sheet.getByRole("alert"))
      .toHaveTextContent(t("essay.citationLength", { max: CITATION_TEXT_MAX }));

    await ownText.fill("Dropped");
    await sheet.getByRole(...named("button", t("essay.cancel"))).click();

    await expect.element(sheet).not.toBeInTheDocument();
    await expect.element(chip).toBeVisible();

    await chip.click();
    await ownText.fill("Barry 112");
    await done.click();
    const custom = page.getByRole(
      ...named("button", t("essay.citationName", { text: "Barry 112" })),
    );

    await expect.element(custom).toHaveFocus();

    const action = holdAction(vi.mocked(saveParagraphAction));
    await page.getByRole(...named("button", t("essay.save"))).click();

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

    await expect
      .element(page.getByText(t("essay.paragraphSaved")))
      .toBeVisible();

    await custom.click();
    await ownText.fill("");
    await done.click();

    await expect.element(chip).toBeVisible();

    await rendered.unmount();

    await renderInSite(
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
        t("essay.missingCitationName", {
          name: t("essay.citationName", { text: "Barry 112" }),
        }),
      ),
    );

    await expect
      .element(missing)
      .toHaveTextContent(`[Barry 112] · ${t("essay.noLongerInZotero")}`);

    await missing.click();

    await expect
      .element(sheet.getByText(t("essay.noLongerInZotero")))
      .toBeVisible();

    await sheet
      .getByRole(...named("button", t("essay.replaceCitation")))
      .click();
    const picker = page.getByRole(
      ...named("dialog", t("essay.citationPicker")),
    );
    await picker
      .getByRole(...named("button", containing("Rising Tide")))
      .click();

    await expect.element(chip).toBeVisible();

    await chip.click();
    await sheet.getByRole(...named("button", t("essay.remove"))).click();

    await expect.element(chip).not.toBeInTheDocument();
  });
});
