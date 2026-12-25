// A paragraph's draft in the editor, across saves and visits: Next.js keeps
// the editor's page, with its state, while another page shows.

import React, { type JSX, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { push, replace } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { saveParagraphAction } from "@/actions/features/essays/essay-actions.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type {
  ParagraphTarget,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";
import { essayPath } from "@/util/features/essays/essay-path.ts";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

const TITLE = "Rivers Remembered";
const ADDRESS = {
  grimoireId: sampleGrimoireId(),
  essayId: samplePassageId(),
};
const PARAGRAPH: ParagraphView = {
  id: sampleNodeId(),
  section: null,
  text: "The roads closed.",
  version: 0,
  citations: [],
};

const NEXT: ParagraphView = {
  ...PARAGRAPH,
  id: sampleNodeId(),
  text: "The towns rebuilt.",
};
const NEWER: ParagraphView = {
  ...PARAGRAPH,
  text: "The roads reopened.",
  version: 1,
};
const CONFLICT = {
  kind: "conflict",
  latest: NEWER,
  version: NEWER.version,
  savedBy: "Fern",
  savedAt: new Date("2026-08-01T12:00:00Z"),
} as const;

function editor(
  target: ParagraphTarget,
  current: ParagraphView | undefined,
  paragraphs: readonly ParagraphView[] = [PARAGRAPH],
): JSX.Element {
  return (
    <ParagraphEditor
      address={ADDRESS}
      title={TITLE}
      target={target}
      view={{
        paragraphs,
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
const saveAnyway = page.getByRole(...named("button", COPY.saveAnyway));

describe("opening a paragraph", () => {
  test("focuses the text, with the caret at its end", async () => {
    await render(editor({ id: PARAGRAPH.id }, PARAGRAPH));

    await expect.element(field).toHaveFocus();

    await userEvent.keyboard(" The towns rebuilt.");

    await expect
      .element(field)
      .toHaveTextContent("The roads closed. The towns rebuilt.");
  });

  test("leaves focus alone when the page loads at its address", async () => {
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
  test("the text takes focus after a save and after accepting newer text", async () => {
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
    await render(
      editor({ place: { kind: "after", id: PARAGRAPH.id } }, undefined),
    );
    await field.fill("The towns rebuilt.");
    await save.click();
    await add.called;
    const added: ParagraphView = {
      ...PARAGRAPH,
      id: sampleNodeId(),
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

  test("a conflict that the user discarded is gone when they return", async () => {
    const refused = holdAction(vi.mocked(saveParagraphAction));
    const { rerender } = await render(keptEditor("visible"));
    await field.fill("The roads flooded.");
    await save.click();
    await refused.called;
    refused.answer(CONFLICT);

    await expect.element(saveAnyway).toBeVisible();

    await page.getByRole(...named("link", COPY.backToEssay(TITLE))).click();
    await page.getByRole(...named("button", COPY.discard)).click();
    await rerender(keptEditor("hidden"));
    await rerender(keptEditor("visible"));

    await expect.element(field).toHaveTextContent(NEWER.text);
    await expect.element(saveAnyway).not.toBeInTheDocument();
  });

  test("a removed paragraph's conflict closes, and its draft stays, after the user accepts the removal", async () => {
    const refused = holdAction(vi.mocked(saveParagraphAction));
    await render(keptEditor("visible"));
    await field.fill("The roads flooded.");
    await save.click();
    await refused.called;
    refused.answer({ ...CONFLICT, latest: undefined });
    await page.getByRole(...named("button", COPY.acceptNewerText)).click();

    expect(replace).toHaveBeenCalledWith(essayPath(ADDRESS));
    await expect.element(saveAnyway).not.toBeInTheDocument();
    await expect.element(field).toHaveTextContent("The roads flooded.");
  });

  test("the text is read-only while the next paragraph loads", async () => {
    const paragraphs = [PARAGRAPH, NEXT];
    const next = Promise.withResolvers<JSX.Element>();
    const { rerender } = await render(
      editor({ id: PARAGRAPH.id }, PARAGRAPH, paragraphs),
    );
    push.mockImplementationOnce(() => {
      startTransition(() =>
        rerender(<React.Fragment key="next">{next.promise}</React.Fragment>),
      );
    });
    await page.getByRole(...named("button", COPY.next)).click();

    await expect.element(field).toHaveAttribute("contenteditable", "false");
    await expect.element(field).toHaveTextContent(PARAGRAPH.text);

    next.resolve(editor({ id: NEXT.id }, NEXT, paragraphs));

    await expect.element(field).toHaveTextContent(NEXT.text);
    await expect.element(field).toHaveAttribute("contenteditable", "true");
  });
});

describe("a refresh with newer text", () => {
  test("replaces text without changes, and a later save sends its version", async () => {
    const { rerender } = await render(editor({ id: PARAGRAPH.id }, PARAGRAPH));
    await rerender(editor({ id: PARAGRAPH.id }, NEWER));

    await expect.element(field).toHaveTextContent(NEWER.text);

    const saving = holdAction(vi.mocked(saveParagraphAction));
    await field.fill("The roads froze.");
    await save.click();
    const [request] = await saving.called;

    expect(request).toMatchObject({ change: { version: NEWER.version } });
  });

  test("keeps a draft with changes, and its version", async () => {
    const { rerender } = await render(editor({ id: PARAGRAPH.id }, PARAGRAPH));
    await field.fill("The roads flooded.");
    await rerender(editor({ id: PARAGRAPH.id }, NEWER));

    await expect.element(field).toHaveTextContent("The roads flooded.");

    const saving = holdAction(vi.mocked(saveParagraphAction));
    await save.click();
    const [request] = await saving.called;

    expect(request).toMatchObject({ change: { version: PARAGRAPH.version } });
  });
});
