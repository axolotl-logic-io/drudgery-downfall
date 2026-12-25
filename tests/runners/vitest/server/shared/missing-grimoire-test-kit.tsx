import { siteHtml } from "#tests/runners/vitest/server/shared/page-html-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";

async function isGrimoirePageNotFound(grimoireId: string): Promise<boolean> {
  const page = await GrimoirePage({
    params: Promise.resolve({ grimoireId }),
    searchParams: Promise.resolve({}),
  });
  const html = siteHtml(page);
  const missing = siteHtml(
    <PageNotFound message={t("problems.cases.not-found")} />,
  );
  return html === missing;
}

export { isGrimoirePageNotFound };
