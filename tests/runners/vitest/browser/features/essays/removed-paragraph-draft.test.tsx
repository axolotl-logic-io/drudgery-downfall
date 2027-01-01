import type { JSX } from "react";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  PASSAGE,
  setUpGoalPage,
} from "#tests/runners/vitest/browser/features/goals/render-goal-page-test-kit.tsx";
import { mockEssayPage } from "#tests/runners/vitest/browser/shared/goal-page-test-kit.ts";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { goalRoute } from "@/web/features/goals/goal-route.tsx";

const PARAGRAPH = {
  id: sampleNodeId(),
  kind: "paragraph",
  parentId: null,
  content: "The roads closed.",
  version: 0,
} as const;

async function paragraphPage(): Promise<JSX.Element> {
  return inPageFrame(
    await goalRoute({
      goalId: FOX_GOAL.id,
      part: PASSAGE.id,
      query: { paragraph: PARAGRAPH.id },
    }),
  );
}

describe("a paragraph's page", () => {
  beforeEach(setUpGoalPage);

  test("keeps an unsaved draft and links back to the essay when someone else removes the paragraph", async () => {
    const draft = "The roads flooded, and the bridge went with them.";
    const back = page.getByRole(
      ...named("link", t("essay.backToEssay", { title: PASSAGE.name ?? "" })),
    );
    mockEssayPage(PASSAGE, { nodes: [PARAGRAPH] });
    const { rerender } = await render(await paragraphPage());
    await page.getByRole(...named("textbox", t("essay.paragraphText"))).fill(draft);

    await expect.element(page.getByText(draft)).toBeVisible();
    await expect.element(back).not.toBeInTheDocument();

    mockEssayPage(PASSAGE, { nodes: [] });
    await rerender(await paragraphPage());

    await expect.element(page.getByText(draft)).toBeVisible();
    await expect.element(back).toBeVisible();
  });
});
