// The grimoire page at a paragraph's address.

import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { NODE_ID } from "@/domain/features/essays/outline.ts";
import { named } from "../../../../support/stable/named.ts";
import { mockEssayPage } from "../../../grimoires/grimoire-page-mock.ts";
import { FOX_GRIMOIRE } from "../../page-fixtures.ts";
import { inPageFrame } from "../../page-frame-test-kit.tsx";
import { PASSAGE, setUpGrimoirePage } from "./grimoire-page-test-kit.tsx";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("../../../auth/current-user-test-kit.ts"),
);
vi.mock(
  import("@/server/features/experience/experience-reads.ts"),
  () => import("../../../experience/experience-reads-test-kit.ts"),
);
vi.mock(
  import("next/navigation"),
  () => import("../../../components/router-test-kit.ts"),
);
vi.mock(import("next/server"), () => ({
  connection: (): Promise<void> => Promise.resolve(),
}));

const PARAGRAPH = {
  id: NODE_ID.parse(crypto.randomUUID()),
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

  test("keeps an unsaved draft when someone else removes the paragraph", {
    tags: ["feedback-recovery"],
  }, async () => {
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
