import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/features/grimoires/membership-actions.ts";
import { Alert } from "@/components/base/form-message.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { Grimoires } from "@/components/features/grimoires/grimoires.tsx";
import { PendingGrimoires } from "@/components/features/grimoires/pending-grimoires.tsx";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readGrimoiresPage } from "@/server/features/grimoires/grimoires-page-reads.ts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("grimoiresPage.name") }) };
}

export default async function GrimoiresPage({
  searchParams,
}: PageProps<"/grimoires">): Promise<JSX.Element> {
  const t = await getTranslations();
  const [{ q, zotero }, user] = await Promise.all([
    searchParams,
    requireUser(),
  ]);
  let query = "";
  if (typeof q === "string") {
    query = q.trim();
  } else if (q !== undefined) {
    query = q[0]?.trim() ?? "";
  }
  const { pending, ...grimoires } = await readGrimoiresPage(user.id, query);
  return (
    <PageWorkspace gap={4}>
      {zotero === "failed" && <Alert>{t("zotero.setup.requestEnded")}</Alert>}
      {zotero === "site-fault" && (
        <Alert>{t("zotero.setup.connectFault")}</Alert>
      )}
      <PendingGrimoires
        answerAction={answerInvitationAction}
        grimoires={pending}
      />
      <Grimoires {...grimoires} query={query} />
    </PageWorkspace>
  );
}
