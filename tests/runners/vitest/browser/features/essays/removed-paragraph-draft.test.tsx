// The grimoire page at a paragraph's address.

import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  PASSAGE,
  setUpGrimoirePage,
} from "#tests/runners/vitest/browser/features/grimoires/render-grimoire-page-test-kit.tsx";
import { mockEssayPage } from "#tests/runners/vitest/browser/shared/grimoire-page-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);
vi.mock(
  import("@/server/features/experience/experience-reads.ts"),
  () =>
    import("#tests/runners/vitest/browser/shared/experience-reads-test-kit.ts"),
);
vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);
vi.mock(import("next/server"), () => ({
  connection: (): Promise<void> => Promise.resolve(),
}));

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

  test("keeps an unsaved draft when someone else removes the paragraph", async () => {
    const draft = "The roads flooded, and the bridge went with them.";
    mockEssayPage(PASSAGE, { nodes: [PARAGRAPH] });
    const { rerender } = await render(await paragraphPage());
    await page
      .getByRole(...named("textbox", ESSAY_COPY.paragraphText))
      .fill(draft);

    await expect.element(page.getByText(draft)).toBeVisible();

    mockEssayPage(PASSAGE, { nodes: [] });
    await rerender(await paragraphPage());

    await expect.element(page.getByText(draft)).toBeVisible();
  });
});
