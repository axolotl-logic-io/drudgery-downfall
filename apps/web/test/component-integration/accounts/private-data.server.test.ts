// One user's grimoires stay closed to another, against the test database. On
// the pages, another user's grimoire is not found, exactly as an unknown id's
// is, and the Grimoires page lists each user only the grimoires open to them.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { inSiteFrame } from "../app/site-frame-test-kit.tsx";
import { siteHeaderAt } from "../app/site-header-test-kit.tsx";
import { isGrimoirePageNotFound } from "../grimoires/missing-grimoire-test-kit.tsx";
import { signIn } from "../test-database/session-test-kit.ts";
import { twoUsers } from "../test-database/two-users-test-kit.ts";

// Grimoires' finder searches through the router, which a page rendered to HTML
// here has none of.
vi.mock(import("next/navigation"), async (importOriginal) => {
  const { useRouter } = await import("../../support/router-test-kit.ts");
  return { ...(await importOriginal()), useRouter };
});

// The grimoire page and its site header, as HTML for the signed-in user.
async function grimoirePageHtml(grimoireId: string): Promise<string> {
  const [page, header] = await Promise.all([
    GrimoirePage({
      params: Promise.resolve({ grimoireId }),
      searchParams: Promise.resolve({}),
    }),
    siteHeaderAt(["grimoires", grimoireId]),
  ]);
  return renderToStaticMarkup(await inSiteFrame(page, header));
}

// The signed-in user's Grimoires page, as HTML.
async function grimoiresHtml(): Promise<string> {
  return renderToStaticMarkup(
    await GrimoiresPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve({ view: "all" }),
    }),
  );
}

// The names of the grimoires that the HTML holds.
function grimoiresIn(html: string, list: readonly Grimoire[]): string[] {
  return list.flatMap(({ name }) => {
    if (html.includes(name)) {
      return [name];
    }
    return [];
  });
}

describe("grimoires that aren't shared", () => {
  test("another user's grimoire page can't be found", async () => {
    const { her, herData, other } = await twoUsers();
    const hers = await herData.grimoire("Her den");
    await signIn(other);

    await expect(isGrimoirePageNotFound(grimoireIdFixture())).resolves.toBe(
      true,
    );
    await expect(isGrimoirePageNotFound(hers.id)).resolves.toBe(true);
    await expect(grimoirePageHtml(hers.id)).resolves.not.toContain(hers.name);

    await signIn(her);

    await expect(grimoirePageHtml(hers.id)).resolves.toContain(hers.name);
  });

  test("each sees only their own grimoires", async () => {
    const { herData, other, otherData } = await twoUsers();
    const both = [
      await herData.grimoire("Glaze notes"),
      await otherData.grimoire("Evening sketches"),
    ];
    const [hers, theirs] = both.map(({ name }) => name);

    expect(grimoiresIn(await grimoiresHtml(), both)).toStrictEqual([hers]);

    await signIn(other);

    expect(grimoiresIn(await grimoiresHtml(), both)).toStrictEqual([theirs]);
  });
});
