import type { JSX } from "react";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  PASSAGE,
  setUpGrimoirePage,
} from "#tests/runners/vitest/browser/features/grimoires/render-grimoire-page-test-kit.tsx";
import { mockEssayPage } from "#tests/runners/vitest/browser/shared/grimoire-page-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";

const PARAGRAPH = {
  id: sampleNodeId(),
  kind: "paragraph",
  parentId: null,
  content: "The roads closed.",
  version: 0,
} as const;

async function paragraphPage(): Promise<JSX.Element> {
  return inPageFrame(
    await GrimoirePage({
      params: Promise.resolve({ grimoireId: FOX_GRIMOIRE.id }),
      searchParams: Promise.resolve({
        section: PASSAGE.id,
        paragraph: PARAGRAPH.id,
      }),
    }),
  );
}

describe("a paragraph's page", () => {
  beforeEach(setUpGrimoirePage);

  test("keeps an unsaved draft and links back to the essay when someone else removes the paragraph", async () => {
    const draft = "The roads flooded, and the bridge went with them.";
    const back = page.getByRole(
      ...named("link", t("essay.backToEssay", { title: PASSAGE.name })),
    );
    mockEssayPage(PASSAGE, { nodes: [PARAGRAPH] });
    const { rerender } = await render(await paragraphPage());
    await page
      .getByRole(...named("textbox", t("essay.paragraphText")))
      .fill(draft);

    await expect.element(page.getByText(draft)).toBeVisible();
    await expect.element(back).not.toBeInTheDocument();

    mockEssayPage(PASSAGE, { nodes: [] });
    await rerender(await paragraphPage());

    await expect.element(page.getByText(draft)).toBeVisible();
    await expect.element(back).toBeVisible();
  });
});
