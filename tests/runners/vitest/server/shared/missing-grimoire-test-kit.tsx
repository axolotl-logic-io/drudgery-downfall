import { renderToStaticMarkup } from "react-dom/server";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";
import { userMessage } from "@/util/shared/app-error.ts";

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
