// A paragraph's draft in the editor, across saves and visits: Next.js keeps
// the editor's page, with its state, while another page shows.

import React, { type JSX } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { saveParagraphAction } from "@/actions/features/essays/essay-actions.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type {
  ParagraphTarget,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";
import { essayPath } from "@/util/features/essays/essay-path.ts";
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import {
  grimoireIdFixture,
  nodeIdFixture,
  passageIdFixture,
} from "../../../../support/id-fixtures.ts";
import { push } from "../../../../support/router-test-kit.ts";
import { named } from "../../../../support/stable/named.ts";

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/router-test-kit.ts"),
);

const TITLE = "Rivers Remembered";
const ADDRESS = {
  grimoireId: grimoireIdFixture(),
  essayId: passageIdFixture(),
};
const PARAGRAPH: ParagraphView = {
  id: nodeIdFixture(),
  section: null,
  text: "The roads closed.",
  version: 0,
  citations: [],
};

function editor(
  target: ParagraphTarget,
  current: ParagraphView | undefined,
): JSX.Element {
  return (
    <ParagraphEditor
      address={ADDRESS}
      title={TITLE}
      target={target}
      view={{
        paragraphs: [PARAGRAPH],
        current,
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

function keptEditor(mode: "visible" | "hidden"): JSX.Element {
  return (
    <React.Activity mode={mode}>
      {editor({ id: PARAGRAPH.id }, PARAGRAPH)}
    </React.Activity>
  );
}

const field = page.getByRole(...named("textbox", COPY.paragraphText));
const save = page.getByRole(...named("button", COPY.save));

describe("opening a paragraph", () => {
  test("focuses the text, with the caret at its end", {
    tags: ["keyboard-focus"],
  }, async () => {
    await render(editor({ id: PARAGRAPH.id }, PARAGRAPH));

    await expect.element(field).toHaveFocus();

    await userEvent.keyboard(" The towns rebuilt.");

    await expect
      .element(field)
      .toHaveTextContent("The roads closed. The towns rebuilt.");
  });

  test("leaves focus alone when the page loads at its address", {
    tags: ["keyboard-focus"],
  }, async () => {
    const shown = (
      <NotificationProvider>
        {editor({ id: PARAGRAPH.id }, PARAGRAPH)}
      </NotificationProvider>
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(shown);
    document.body.append(container);
    const root = hydrateRoot(container, shown);
    try {
      await expect.element(field).toBeEnabled();
      await expect.element(field).toHaveAttribute("contenteditable", "true");
      expect(document.body).toHaveFocus();
    } finally {
      root.unmount();
      container.remove();
    }
  });
});

describe("paragraph draft", () => {
  test("the text takes focus after a save and after accepting newer text", {
    tags: ["keyboard-focus"],
  }, async () => {
    const saving = holdAction(vi.mocked(saveParagraphAction));
    await render(editor({ id: PARAGRAPH.id }, PARAGRAPH));
    await field.fill("The roads flooded.");
    await save.click();
    await saving.called;
    saving.answer({
      kind: "saved",
      current: { ...PARAGRAPH, text: "The roads flooded.", version: 1 },
      previous: undefined,
      next: undefined,
    });

    await expect.element(field).toHaveFocus();

    const refused = holdAction(vi.mocked(saveParagraphAction));
    await field.fill("The roads froze.");
    await save.click();
    await refused.called;
    refused.answer({
      kind: "conflict",
      latest: { ...PARAGRAPH, text: "The roads reopened.", version: 2 },
      version: 2,
      savedBy: "Fern",
      savedAt: new Date("2026-08-01T12:00:00Z"),
    });
    await page.getByRole(...named("button", COPY.acceptNewerText)).click();

    await expect.element(field).toHaveTextContent("The roads reopened.");
    await expect.element(field).toHaveFocus();
  });

  test("a new paragraph saved twice is added once", async () => {
    const add = holdAction(vi.mocked(saveParagraphAction));
    await render(editor({ after: PARAGRAPH.id }, undefined));
    await field.fill("The towns rebuilt.");
    await save.click();
    await add.called;
    const added: ParagraphView = {
      ...PARAGRAPH,
      id: nodeIdFixture(),
      text: "The towns rebuilt.",
    };
    add.answer({
      kind: "saved",
      current: added,
      previous: PARAGRAPH.id,
      next: undefined,
    });

    await expect.element(page.getByText(COPY.paragraphSaved)).toBeVisible();

    const change = holdAction(vi.mocked(saveParagraphAction));
    await field.fill("The towns rebuilt slowly.");
    await save.click();
    const [request] = await change.called;
    change.answer({
      kind: "saved",
      current: { ...added, text: "The towns rebuilt slowly.", version: 1 },
      previous: PARAGRAPH.id,
      next: undefined,
    });

    expect(request).toMatchObject({
      change: {
        id: added.id,
        version: added.version,
        text: "The towns rebuilt slowly.",
      },
    });
  });

  test("discarded changes stay discarded when the user returns", async () => {
    const { rerender } = await render(keptEditor("visible"));
    await field.fill("The roads flooded.");
    await page.getByRole(...named("link", COPY.backToEssay(TITLE))).click();
    await page.getByRole(...named("button", COPY.discard)).click();

    expect(push).toHaveBeenCalledWith(essayPath(ADDRESS));

    await rerender(keptEditor("hidden"));

    await expect.element(field).not.toBeInTheDocument();

    await rerender(keptEditor("visible"));

    await expect.element(field).toHaveTextContent(PARAGRAPH.text);
  });
});
