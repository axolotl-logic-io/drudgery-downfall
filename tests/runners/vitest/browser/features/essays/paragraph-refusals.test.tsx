import { redirect } from "next/navigation";
import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { errorPassedOn } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { nextRenderingUpdate } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { chooseOption } from "#tests/runners/vitest/browser/shared/stable/combobox.browser.ts";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  changeOutlineAction,
  saveParagraphAction,
} from "@/actions/features/essays/essay-actions.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import type {
  ParagraphAnswer,
  ParagraphTarget,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";
import { paragraphEditor } from "./paragraph-editor-test-kit.tsx";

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

const field = page.getByRole(...named("textbox", t("essay.paragraphText")));
const save = page.getByRole(...named("button", t("essay.save")));

function editor(target: ParagraphTarget = { id: PARAGRAPH.id }): JSX.Element {
  return paragraphEditor(
    PARAGRAPH,
    {
      paragraphs: [PARAGRAPH, NEXT_PARAGRAPH],
      current: "id" in target ? PARAGRAPH : undefined,
      sections: [SECTION],
    },
    { target },
  );
}

async function moveToSection(): Promise<void> {
  await page.getByRole(...named("button", t("essay.moveTo"))).click();
  await chooseOption(
    page.getByRole(...named("combobox", t("essay.destination"))),
    SECTION.name,
  );
  await page
    .getByRole(...named("dialog", t("essay.moveTo")))
    .getByRole(...named("button", t("essay.save")))
    .click();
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
      problem: t("essay.paragraphFailed"),
    },
    {
      why: "finds the user signed out",
      answer: () =>
        Promise.resolve({ kind: "problem", text: t("essay.signedOut") }),
      problem: t("essay.signedOut"),
    },
    {
      why: "finds the paragraph gone",
      answer: () => Promise.resolve({ kind: "missing" }),
      problem: t("essay.paragraphUnavailable"),
    },
    {
      why: "finds the place for a new paragraph gone",
      answer: () => Promise.resolve({ kind: "missing" }),
      target: { place: { kind: "after", id: PARAGRAPH.id } },
      problem: t("essay.paragraphPlaceUnavailable"),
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
    await page.getByRole(...named("button", t("essay.next"))).click();
    await saving.called;
    await expect.element(field).not.toHaveFocus();
    saving.answer({ kind: "problem", text: t("essay.signedOut") });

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
      .element(page.getByRole(...named("heading", t("essay.savedText"))))
      .toHaveFocus();
  });

  test("goes on to Next when it is a redirect", async () => {
    vi.mocked(saveParagraphAction).mockImplementationOnce(() =>
      redirect("/sign-in"),
    );

    await expect(
      errorPassedOn(editor(), async () => {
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
    const dialog = page.getByRole(...named("dialog", t("essay.moveTo")));

    await expect
      .element(dialog.getByRole("alert"))
      .toHaveTextContent(t("essay.failed"));

    await dialog.getByRole(...named("button", t("essay.cancel"))).click();

    await expect.element(field).toHaveTextContent(DRAFT);
  });

  test("goes on to Next when it is a redirect", async () => {
    vi.mocked(changeOutlineAction).mockImplementationOnce(() =>
      redirect("/sign-in"),
    );

    await expect(errorPassedOn(editor(), moveToSection)).resolves.toMatchObject(
      {
        message: "NEXT_REDIRECT",
      },
    );
  });
});
