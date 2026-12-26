import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import { paragraphEditor } from "./paragraph-editor-test-kit.tsx";

const CITATION = crypto.randomUUID();
const first: ParagraphView = {
  id: sampleNodeId(),
  section: "Introduction",
  text: "The water rose.",
  version: 0,
  citations: [],
};
const before: ParagraphView = {
  ...first,
  id: sampleNodeId(),
  text: `The levees held. \uFFFC${CITATION}\uFFFC`,
  citations: [
    {
      id: CITATION,
      text: "Barry 112",
      defaultText: "Barry",
      ownText: "Barry 112",
      entry: [],
      href: null,
      referenceId: null,
    },
  ],
};
const current: ParagraphView = {
  ...first,
  id: sampleNodeId(),
  section: "Floods",
  text: "The roads closed.",
};
const after: ParagraphView = {
  ...first,
  id: sampleNodeId(),
  section: "Aftermath",
  text: "The towns rebuilt.",
};

const VIEW = { paragraphs: [first, before, current, after], index: 2 };

describe("paragraph context", () => {
  test("the writer chooses which paragraphs show around the one being edited, and the choice is kept", async () => {
    const view = await render(paragraphEditor(current, VIEW));
    const context = page.getByRole(...named("button", t("essay.context")));
    const sheet = page.getByRole(...named("dialog", t("essay.contextTitle")));
    const earlier = page.getByText("The levees held. [Barry 112]");
    const later = page.getByText(after.text);
    const distant = page.getByText(first.text);
    const field = page.getByRole(...named("textbox", t("essay.paragraphText")));

    await expect.element(earlier).not.toBeInTheDocument();
    await expect.element(later).not.toBeInTheDocument();

    await context.click();

    await expect
      .element(
        sheet.getByRole(...named("button", t("essay.contextModes.none"))),
      )
      .toHaveAttribute("aria-pressed", "true");

    await sheet
      .getByRole(...named("button", t("essay.contextModes.before")))
      .click();

    await expect.element(earlier).toBeVisible();
    await expect.element(later).not.toBeInTheDocument();

    await context.click();
    await sheet
      .getByRole(...named("button", t("essay.contextModes.after")))
      .click();

    await expect.element(earlier).not.toBeInTheDocument();
    await expect.element(later).toBeVisible();

    await context.click();
    await sheet
      .getByRole(...named("button", t("essay.contextModes.both")))
      .click();

    await expect.element(distant).not.toBeInTheDocument();
    await expect
      .element(
        page.getByText(
          t("essay.contextSection", {
            position: t("essay.contextModes.before"),
            section: "Introduction",
          }),
        ),
      )
      .toBeVisible();
    await expect
      .element(
        page.getByText(
          t("essay.contextSection", {
            position: t("essay.contextModes.after"),
            section: "Aftermath",
          }),
        ),
      )
      .toBeVisible();
    await expect.element(field).toHaveTextContent(current.text);
    expect(earlier.element().compareDocumentPosition(field.element())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(field.element().compareDocumentPosition(later.element())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );

    await view.unmount();

    await render(
      paragraphEditor(current, VIEW, {
        address: { grimoireId: sampleGrimoireId(), essayId: samplePassageId() },
      }),
    );

    await expect.element(earlier).toBeVisible();
    await expect.element(later).toBeVisible();

    await context.click();

    await expect
      .element(
        sheet.getByRole(...named("button", t("essay.contextModes.both"))),
      )
      .toHaveAttribute("aria-pressed", "true");

    await sheet
      .getByRole(...named("button", t("essay.contextModes.all")))
      .click();

    await expect.element(distant).toBeVisible();
    expect(distant.element().compareDocumentPosition(earlier.element())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    await expect.element(earlier).toBeVisible();
    await expect.element(later).toBeVisible();

    await context.click();
    await sheet
      .getByRole(...named("button", t("essay.contextModes.none")))
      .click();

    await expect.element(earlier).not.toBeInTheDocument();
    await expect.element(later).not.toBeInTheDocument();
    await expect.element(context).toHaveFocus();
  });
});
