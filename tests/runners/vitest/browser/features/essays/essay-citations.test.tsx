import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { pasteText } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { saveParagraphAction } from "@/actions/features/essays/essay-actions.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import { CITATION_TEXT_MAX } from "@/shared/constants/essays.ts";
import { citationMarker } from "@/shared/features/essays/citation-marker.ts";
import { paragraphEditor } from "./paragraph-editor-test-kit.tsx";

const PROSE = "The water rose.";
const PARAGRAPH: ParagraphView = {
  id: sampleNodeId(),
  section: "Floods",
  text: PROSE,
  version: 0,
  citations: [],
};

describe("the citations an essay has", () => {
  test("nothing adds another one", async () => {
    await renderInSite(paragraphEditor(PARAGRAPH));
    const field = page.getByRole(...named("textbox", t("essay.paragraphText")));

    await expect.element(field).toBeVisible();

    field.element().focus();
    document.getSelection()?.selectAllChildren(field.element());
    document.getSelection()?.collapseToEnd();
    pasteText(field, " Plain paste.", "<strong>Rich paste.</strong>");

    await expect.element(field).toHaveTextContent(`${PROSE} Plain paste.`);
    await expect.element(field.getByText("Rich paste.")).not.toBeInTheDocument();
    await expect.element(field.getByRole("button")).not.toBeInTheDocument();
  });

  test("a citation's text can be changed and put back, and the citation removed", async () => {
    const id = crypto.randomUUID();
    const original = {
      id,
      text: "Barry",
      defaultText: "Barry",
      ownText: null,
      entry: [
        { text: "Barry, John M. ", italic: false },
        { text: "Rising Tide.", italic: true },
      ],
    };
    const cited = {
      ...PARAGRAPH,
      text: `${PROSE} ${citationMarker(id)}`,
      citations: [original],
    };
    await renderInSite(paragraphEditor(cited));
    const sheet = page.getByRole(...named("dialog", t("essay.citation")));
    const ownText = sheet.getByRole(...named("textbox", t("essay.citationText")));
    const done = sheet.getByRole(...named("button", t("essay.citationDone")));
    const chip = page.getByRole(...named("button", t("essay.citationName", { text: "Barry" })));
    chip.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(ownText).toHaveFocus();

    await expect.element(ownText).toHaveAttribute("maxlength", `${CITATION_TEXT_MAX}`);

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

    await expect.element(page.getByText(t("essay.paragraphSaved"))).toBeVisible();

    await custom.click();
    await ownText.fill("");
    await done.click();

    await expect.element(chip).toBeVisible();

    await chip.click();
    await sheet.getByRole(...named("button", t("essay.remove"))).click();

    await expect.element(chip).not.toBeInTheDocument();
  });
});
