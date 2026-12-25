import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

// The page renders here outside Next's App Router.
vi.mock(import("next/navigation"), async (importOriginal) => {
  const { usePathname, useRouter, useSearchParams } = await import(
    "#tests/runners/vitest/shared/router-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    usePathname,
    useRouter,
    useSearchParams,
  };
});

async function pageHtml(
  query: Readonly<Record<string, string>>,
): Promise<string> {
  return renderToStaticMarkup(
    await GrimoiresPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(query),
    }),
  );
}

describe("the Grimoires page", () => {
  test("shows each user only their own grimoires", async () => {
    const { herData, other, otherData } = await twoUsers();
    const hers = await herData.grimoire("Glaze notes");
    const theirs = await otherData.grimoire("Evening sketches");

    const herPage = await pageHtml({ view: "all" });
    expect(herPage).toContain(hers.name);
    expect(herPage).not.toContain(theirs.name);

    await signIn(other);

    const theirPage = await pageHtml({ view: "all" });
    expect(theirPage).toContain(theirs.name);
    expect(theirPage).not.toContain(hers.name);
  });

  test("says that a Zotero request ended only when its address does", async () => {
    await twoUsers();

    await expect(pageHtml({ zotero: "failed" })).resolves.toContain(
      ZOTERO_COPY.setup.requestEnded,
    );
    await expect(pageHtml({ zotero: "site-fault" })).resolves.toContain(
      renderToStaticMarkup(ZOTERO_COPY.setup.connectFault),
    );
    await expect(pageHtml({ zotero: "other" })).resolves.not.toContain(
      ZOTERO_COPY.setup.requestEnded,
    );
    await expect(pageHtml({})).resolves.not.toContain(
      ZOTERO_COPY.setup.requestEnded,
    );
  });
});
