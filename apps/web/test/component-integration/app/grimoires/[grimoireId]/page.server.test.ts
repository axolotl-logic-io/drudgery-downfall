import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import GrimoirePage, {
  generateMetadata,
} from "@/app/grimoires/[grimoireId]/page.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { pageTitle } from "@/copy/shared/site.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import { createGrimoire } from "../../../../support/grimoires/create-grimoire-test-kit.ts";
import { startingPassages } from "../../../../support/test-database/page-reads-test-kit.ts";
import { isGrimoirePageNotFound } from "../../../grimoires/missing-grimoire-test-kit.tsx";
import { twoUsers } from "../../../test-database/two-users-test-kit.ts";

// The page renders here outside Next's App Router, which New passage's dialog
// navigates with; notFound and the rest stay Next's own.
vi.mock(import("next/navigation"), async (importOriginal) => {
  const { useRouter } = await import("../../../../support/router-test-kit.ts");
  return { ...(await importOriginal()), useRouter };
});

// The grimoire's page, as the signed-in user sees it.
async function pageHtml(grimoireId: string): Promise<string> {
  return renderToStaticMarkup(
    await GrimoirePage({
      params: Promise.resolve({ grimoireId }),
      searchParams: Promise.resolve({}),
    }),
  );
}

async function titleOf(
  grimoireId: string,
  query: Readonly<Record<string, string>> = {},
): Promise<unknown> {
  const { title } = await generateMetadata({
    params: Promise.resolve({ grimoireId }),
    searchParams: Promise.resolve(query),
  });
  return title;
}

describe("grimoire page", () => {
  test("the title names the grimoire, the passage it shows, or Members", async () => {
    const { her, herData } = await twoUsers();
    const { id } = await herData.grimoire("Fox den");
    const { tasks } = await startingPassages(her.id, id);

    await expect(titleOf(id)).resolves.toBe(pageTitle("Fox den"));
    await expect(titleOf(id, { section: tasks.id })).resolves.toBe(
      pageTitle(tasks.name),
    );
    await expect(titleOf(id, { section: "members" })).resolves.toBe(
      pageTitle(GRIMOIRE_MEMBERS_COPY.heading),
    );
  });

  test("the grimoire's starting context appears on Overview", async () => {
    const { her } = await twoUsers();
    const startingContext = "Learn more about foxes";
    const grimoire = await createGrimoire(
      her.id,
      GRIMOIRE_NAME.parse("Own fox"),
      {
        startingContext,
      },
    );

    const html = await pageHtml(grimoire.id);

    expect(html).toContain(startingContext);
  });
});

describe("opening a grimoire", () => {
  test("another user's grimoire is not found", async () => {
    const { otherData } = await twoUsers();
    const foreign = await otherData.grimoire("Private den");

    await expect(isGrimoirePageNotFound(foreign.id)).resolves.toBe(true);
    await expect(titleOf(foreign.id)).resolves.toBe(
      pageTitle(PROBLEMS_COPY.notFoundHeading),
    );
  });
});
