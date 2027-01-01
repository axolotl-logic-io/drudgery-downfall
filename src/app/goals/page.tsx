import type { Metadata } from "next";
import type { JSX } from "react";
import { ZOTERO_OUTCOME } from "@/domain/features/zotero/zotero-setup.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { readGoalsPage } from "@/server/features/goals/goals-page-reads.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { GoalsPage } from "@/web/features/goals/goals-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("goalsPage.name"));
}

export default async function Page({ searchParams }: PageProps<"/goals">): Promise<JSX.Element> {
  const [{ q, zotero }, user] = await Promise.all([searchParams, requireReviewedUser()]);
  let query = "";
  if (typeof q === "string") {
    query = q.trim();
  } else if (q !== undefined) {
    query = q[0]?.trim() ?? "";
  }
  return (
    <GoalsPage
      {...(await readGoalsPage(user.id, query))}
      query={query}
      zoteroOutcome={ZOTERO_OUTCOME.safeParse(zotero).data}
    />
  );
}
