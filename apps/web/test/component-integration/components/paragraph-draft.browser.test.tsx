// A paragraph's draft in the editor, across saves and visits: Next.js keeps
// the editor's page, with its state, while another page shows.

import React, { type JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { saveParagraphAction } from "@/actions/features/essays/essay-actions.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import { NODE_ID } from "@/domain/features/essays/outline.ts";
import type {
  ParagraphTarget,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { essayPath } from "@/util/features/essays/essay-path.ts";
import { holdAction } from "../../support/hold-action-test-kit.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { named } from "../../support/stable/named.ts";
import { push } from "./router-test-kit.ts";

vi.mock(import("next/navigation"), () => import("./router-test-kit.ts"));

const TITLE = "Rivers Remembered";
const ADDRESS = {
  questId: grimoireIdFixture(),
  essayId: PASSAGE_ID.parse(crypto.randomUUID()),
};
const PARAGRAPH: ParagraphView = {
  id: NODE_ID.parse(crypto.randomUUID()),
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

describe("paragraph draft", () => {
  test("a new paragraph saved twice is added once", async () => {
    const add = holdAction(vi.mocked(saveParagraphAction));
    await render(editor({ after: PARAGRAPH.id }, undefined));
    await field.fill("The towns rebuilt.");
    await save.click();
    await add.called;
    const added: ParagraphView = {
      ...PARAGRAPH,
      id: NODE_ID.parse(crypto.randomUUID()),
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
