// Checks that a grimoire's page says the grimoire can't be found. The page
// renders that itself rather than calling notFound(); its page.tsx says why.

import { renderToStaticMarkup } from "react-dom/server";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";
import { userMessage } from "@/util/shared/app-error.ts";

// Opens the page of grimoireId as the signed-in user, and reports whether it is
// the missing grimoire's page.
async function isGrimoirePageNotFound(grimoireId: string): Promise<boolean> {
  const page = await GrimoirePage({
    params: Promise.resolve({ grimoireId }),
    searchParams: Promise.resolve({}),
  });
  const html = renderToStaticMarkup(page);
  const missing = renderToStaticMarkup(
    <PageNotFound message={userMessage("not-found")} />,
  );
  return html === missing;
}

export { isGrimoirePageNotFound };
