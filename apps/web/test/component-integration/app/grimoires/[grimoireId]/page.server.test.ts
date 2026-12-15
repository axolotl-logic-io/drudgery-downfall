import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { grimoireShowsNotFound } from "../../../grimoires/missing-grimoire-test-kit.tsx";
import { twoUsers } from "../../../test-database/two-users-test-kit.ts";

// The page renders here outside Next's App Router, which New list's dialog
// navigates with; notFound and the rest stay Next's own.
vi.mock(import("next/navigation"), async (importOriginal) => {
  const { useRouter } = await import("../../../components/router-test-kit.ts");
  return { ...(await importOriginal()), useRouter };
});

// The quest's page, as the signed-in user sees it.
async function pageHtml(questId: string): Promise<string> {
  return renderToStaticMarkup(
    await GrimoirePage({
      params: Promise.resolve({ grimoireId: questId }),
      searchParams: Promise.resolve({}),
    }),
  );
}

describe("quest page", () => {
  test("a quest shows its workspace", async () => {
    const { herData } = await twoUsers();
    const quest = await herData.quest("Own fox");

    const html = await pageHtml(quest.id);

    expect(html).toContain(quest.name);
  });
});

describe("use_case_open_grimoire", () => {
  test("another user's quest is not found", async () => {
    const { otherData } = await twoUsers();
    const foreign = await otherData.quest("Private den");

    await expect(grimoireShowsNotFound(foreign.id)).resolves.toBe(true);
  });
});
