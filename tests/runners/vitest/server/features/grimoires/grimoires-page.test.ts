import { describe, expect, test, vi } from "vitest";
import { siteHtml } from "#tests/runners/vitest/server/shared/page-html-test-kit.tsx";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import GrimoiresPage from "@/app/grimoires/page.tsx";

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
  return siteHtml(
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
      t("zotero.setup.requestEnded"),
    );
    await expect(pageHtml({ zotero: "site-fault" })).resolves.toContain(
      siteHtml(t("zotero.setup.connectFault")),
    );
    await expect(pageHtml({ zotero: "other" })).resolves.not.toContain(
      t("zotero.setup.requestEnded"),
    );
    await expect(pageHtml({})).resolves.not.toContain(
      t("zotero.setup.requestEnded"),
    );
  });
});
