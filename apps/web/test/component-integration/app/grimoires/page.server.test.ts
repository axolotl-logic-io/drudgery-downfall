import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { twoUsers } from "../../test-database/two-users-test-kit.ts";

// The page renders here outside Next's App Router.
vi.mock(import("next/navigation"), async (importOriginal) => {
  const { usePathname, useRouter, useSearchParams } = await import(
    "../../../support/router-test-kit.ts"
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

test("says that a Zotero request ended only when its address does", async () => {
  await twoUsers();

  await expect(pageHtml({ zotero: "failed" })).resolves.toContain(
    ZOTERO_COPY.setup.requestEnded,
  );
  await expect(pageHtml({ zotero: "other" })).resolves.not.toContain(
    ZOTERO_COPY.setup.requestEnded,
  );
  await expect(pageHtml({})).resolves.not.toContain(
    ZOTERO_COPY.setup.requestEnded,
  );
});
