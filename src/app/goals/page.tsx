import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/features/goals/membership-actions.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { readGoalsPage } from "@/server/features/goals/goals-page-reads.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { Alert } from "@/web/base/form-message.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Goals } from "@/web/features/goals/goals.tsx";
import { PendingGoals } from "@/web/features/goals/pending-goals.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("goalsPage.name"));
}

export default async function GoalsPage({
  searchParams,
}: PageProps<"/goals">): Promise<JSX.Element> {
  const t = await getTranslations();
  const [{ q, zotero }, user] = await Promise.all([searchParams, requireReviewedUser()]);
  let query = "";
  if (typeof q === "string") {
    query = q.trim();
  } else if (q !== undefined) {
    query = q[0]?.trim() ?? "";
  }
  const { pending, ...goals } = await readGoalsPage(user.id, query);
  return (
    <PageWorkspace gap={4}>
      {zotero === "failed" && <Alert>{t("zotero.setup.requestEnded")}</Alert>}
      {zotero === "site-fault" && <Alert>{t("zotero.setup.connectFault")}</Alert>}
      <PendingGoals answerAction={answerInvitationAction} goals={pending} />
      <Goals {...goals} query={query} />
    </PageWorkspace>
  );
}
