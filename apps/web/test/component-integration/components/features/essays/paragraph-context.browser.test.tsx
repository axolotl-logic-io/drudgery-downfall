import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import {
  grimoireIdFixture,
  nodeIdFixture,
  passageIdFixture,
} from "../../../../support/id-fixtures.ts";
import { named } from "../../../../support/stable/named.ts";

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/router-test-kit.ts"),
);

const GRIMOIRE = grimoireIdFixture();
const ESSAY = passageIdFixture();
const CITATION = crypto.randomUUID();
const first: ParagraphView = {
  id: nodeIdFixture(),
  section: "Introduction",
  text: "The water rose.",
  version: 0,
  citations: [],
};
const before: ParagraphView = {
  ...first,
  id: nodeIdFixture(),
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
  id: nodeIdFixture(),
  section: "Floods",
  text: "The roads closed.",
};
const after: ParagraphView = {
  ...first,
  id: nodeIdFixture(),
  section: "Aftermath",
  text: "The towns rebuilt.",
};

function editor(essayId = ESSAY): JSX.Element {
  return (
    <ParagraphEditor
      address={{ grimoireId: GRIMOIRE, essayId }}
      title="Rivers Remembered"
      target={{ id: current.id }}
      view={{
        paragraphs: [first, before, current, after],
        current,
        index: 2,
        section: current.section,
        sectionId: null,
        sections: [],
        canJoin: false,
        collections: [],
      }}
    />
  );
}

describe("paragraph context", () => {
  test("the writer chooses which paragraphs show around the one being edited, and the choice is kept", {
    tags: ["navigation-context"],
  }, async () => {
    const view = await render(editor());
    const context = page.getByRole(...named("button", COPY.context));
    const sheet = page.getByRole(...named("dialog", COPY.contextTitle));
    const earlier = page.getByText("The levees held. [Barry 112]", {
      exact: true,
    });
    const later = page.getByText(after.text, { exact: true });
    const distant = page.getByText(first.text, { exact: true });
    const field = page.getByRole(...named("textbox", COPY.paragraphText));

    await expect.element(earlier).not.toBeInTheDocument();
    await expect.element(later).not.toBeInTheDocument();

    await context.click();

    await expect
      .element(sheet.getByRole(...named("button", COPY.contextModes.none)))
      .toHaveAttribute("aria-pressed", "true");

    await sheet.getByRole(...named("button", COPY.contextModes.before)).click();

    await expect.element(earlier).toBeVisible();
    await expect.element(later).not.toBeInTheDocument();

    await context.click();
    await sheet.getByRole(...named("button", COPY.contextModes.after)).click();

    await expect.element(earlier).not.toBeInTheDocument();
    await expect.element(later).toBeVisible();

    await context.click();
    await sheet.getByRole(...named("button", COPY.contextModes.both)).click();

    await expect.element(distant).not.toBeInTheDocument();
    await expect
      .element(page.getByText("Before · Introduction", { exact: true }))
      .toBeVisible();
    await expect
      .element(page.getByText("After · Aftermath", { exact: true }))
      .toBeVisible();
    await expect.element(field).toHaveTextContent(current.text);
    expect(earlier.element().compareDocumentPosition(field.element())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(field.element().compareDocumentPosition(later.element())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );

    await view.unmount();

    await render(editor(passageIdFixture()));

    await expect.element(earlier).toBeVisible();
    await expect.element(later).toBeVisible();

    await context.click();

    await expect
      .element(sheet.getByRole(...named("button", COPY.contextModes.both)))
      .toHaveAttribute("aria-pressed", "true");

    await sheet.getByRole(...named("button", COPY.contextModes.all)).click();

    await expect.element(distant).toBeVisible();
    expect(distant.element().compareDocumentPosition(earlier.element())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    await expect.element(earlier).toBeVisible();
    await expect.element(later).toBeVisible();

    await context.click();
    await sheet.getByRole(...named("button", COPY.contextModes.none)).click();

    await expect.element(earlier).not.toBeInTheDocument();
    await expect.element(later).not.toBeInTheDocument();
    await expect.element(context).toHaveFocus();
  });
});
