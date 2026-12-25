// A paragraph's save or move that can't go through: the editor says why, and
// the text that the user is writing stays in the field.

import { redirect } from "next/navigation";
import type { JSX } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { nextRenderingUpdate } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { chooseOption } from "#tests/runners/vitest/browser/shared/stable/combobox.browser.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  changeOutlineAction,
  saveParagraphAction,
} from "@/actions/features/essays/essay-actions.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import type {
  ParagraphAnswer,
  ParagraphTarget,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";

// The kit's router, and Next's own redirect and what passes it on.
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  ...(await import("#tests/runners/vitest/shared/router-test-kit.ts")),
}));

const SECTION: Extract<OutlineNode, { readonly kind: "section" }> = {
  id: sampleNodeId(),
  kind: "section",
  parentId: null,
  name: "Floods",
};
const PARAGRAPH: ParagraphView = {
  id: sampleNodeId(),
  section: null,
  text: "The roads closed.",
  version: 0,
  citations: [],
};
const NEXT_PARAGRAPH: ParagraphView = {
  ...PARAGRAPH,
  id: sampleNodeId(),
  text: "The towns rebuilt.",
};
const DRAFT = "The roads flooded.";
const DROPPED = new TypeError("Failed to fetch");

const field = page.getByRole(...named("textbox", COPY.paragraphText));
const save = page.getByRole(...named("button", COPY.save));

function editor(target: ParagraphTarget = { id: PARAGRAPH.id }): JSX.Element {
  return (
    <ParagraphEditor
      address={{ grimoireId: sampleGrimoireId(), essayId: samplePassageId() }}
      title="Rivers Remembered"
      target={target}
      view={{
        paragraphs: [PARAGRAPH, NEXT_PARAGRAPH],
        current: "id" in target ? PARAGRAPH : undefined,
        index: 0,
        section: null,
        sectionId: null,
        sections: [SECTION],
        canJoin: false,
        collections: [],
      }}
    />
  );
}

async function moveToSection(): Promise<void> {
  await page.getByRole(...named("button", COPY.moveTo)).click();
  await chooseOption(
    page.getByRole(...named("combobox", COPY.destination)),
    SECTION.name,
  );
  await page
    .getByRole(...named("dialog", COPY.moveTo))
    .getByRole(...named("button", COPY.save))
    .click();
}

// Runs act on an editor whose action answers with a redirect. Answers the
// error that goes on past the editor, which is how Next gets the redirect.
async function errorPassedOn(act: () => Promise<void>): Promise<unknown> {
  const passedOn = Promise.withResolvers<unknown>();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container, { onUncaughtError: passedOn.resolve });
  root.render(editor());
  try {
    await act();
    return await passedOn.promise;
  } finally {
    root.unmount();
    container.remove();
  }
}

describe("a refused paragraph save", () => {
  test.for<{
    readonly why: string;
    readonly answer: () => Promise<ParagraphAnswer>;
    readonly target?: ParagraphTarget;
    readonly problem: string;
  }>([
    {
      why: "gets no answer",
      answer: () => Promise.reject(DROPPED),
      problem: COPY.paragraphFailed,
    },
    {
      why: "finds the user signed out",
      answer: () => Promise.resolve({ kind: "problem", text: COPY.signedOut }),
      problem: COPY.signedOut,
    },
    {
      why: "finds the paragraph gone",
      answer: () => Promise.resolve({ kind: "missing" }),
      problem: COPY.paragraphUnavailable,
    },
    {
      why: "finds the place for a new paragraph gone",
      answer: () => Promise.resolve({ kind: "missing" }),
      target: { place: { kind: "after", id: PARAGRAPH.id } },
      problem: COPY.paragraphPlaceUnavailable,
    },
  ])(
    "that $why says so and keeps the text",
    async ({ answer, target, problem }) => {
      vi.mocked(saveParagraphAction).mockImplementationOnce(async () => {
        await nextRenderingUpdate();
        return await answer();
      });
      await render(editor(target));
      await field.fill(DRAFT);
      await save.click();

      await expect.element(page.getByRole("alert")).toHaveTextContent(problem);
      await expect.element(field).toHaveTextContent(DRAFT);
      await expect.element(save).toBeEnabled();
      await expect.element(save).toHaveFocus();
    },
  );

  test("from Next puts the focus in the text", async () => {
    const saving = holdAction(vi.mocked(saveParagraphAction));
    await render(editor());
    await field.fill(DRAFT);
    await page.getByRole(...named("button", COPY.next)).click();
    await saving.called;
    await expect.element(field).not.toHaveFocus();
    saving.answer({ kind: "problem", text: COPY.signedOut });

    await expect.element(field).toHaveFocus();
  });

  test("that finds newer text puts the focus on that text's heading", async () => {
    vi.mocked(saveParagraphAction).mockResolvedValueOnce({
      kind: "conflict",
      latest: { ...PARAGRAPH, text: "The roads reopened.", version: 1 },
      version: 1,
      savedBy: "Fern",
      savedAt: new Date("2026-08-01T12:00:00Z"),
    });
    await render(editor());
    await field.fill(DRAFT);
    await save.click();

    await expect
      .element(page.getByRole(...named("heading", COPY.savedText)))
      .toHaveFocus();
  });

  test("goes on to Next when it is a redirect", async () => {
    vi.mocked(saveParagraphAction).mockImplementationOnce(() =>
      redirect("/sign-in"),
    );

    await expect(
      errorPassedOn(async () => {
        await field.fill(DRAFT);
        await save.click();
      }),
    ).resolves.toMatchObject({ message: "NEXT_REDIRECT" });
  });
});

describe("a refused paragraph move", () => {
  test("says so in its dialog and keeps the text", async () => {
    vi.mocked(changeOutlineAction).mockRejectedValueOnce(DROPPED);
    await render(editor());
    await field.fill(DRAFT);
    await moveToSection();
    const dialog = page.getByRole(...named("dialog", COPY.moveTo));

    await expect
      .element(dialog.getByRole("alert"))
      .toHaveTextContent(COPY.failed);

    await dialog.getByRole(...named("button", COPY.cancel)).click();

    await expect.element(field).toHaveTextContent(DRAFT);
  });

  test("goes on to Next when it is a redirect", async () => {
    vi.mocked(changeOutlineAction).mockImplementationOnce(() =>
      redirect("/sign-in"),
    );

    await expect(errorPassedOn(moveToSection)).resolves.toMatchObject({
      message: "NEXT_REDIRECT",
    });
  });
});
