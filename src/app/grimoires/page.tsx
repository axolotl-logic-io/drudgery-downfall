import type { Metadata } from "next";
import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/features/grimoires/membership-actions.ts";
import { Alert } from "@/components/base/form-message.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { Grimoires } from "@/components/features/grimoires/grimoires.tsx";
import { PendingGrimoires } from "@/components/features/grimoires/pending-grimoires.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readGrimoiresPage } from "@/server/features/grimoires/grimoires-page-reads.ts";

export const metadata: Metadata = { title: GRIMOIRES_PAGE_COPY.title };

export default async function GrimoiresPage({
  searchParams,
}: PageProps<"/grimoires">): Promise<JSX.Element> {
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
      {/* A request to connect Zotero that expired or was used already returns
          here, because it no longer says which grimoire it came from. */}
      {zotero === "failed" && <Alert>{ZOTERO_COPY.setup.requestEnded}</Alert>}
      {/* So does one that failed because of a fault in this site. */}
      {zotero === "site-fault" && (
        <Alert>{ZOTERO_COPY.setup.connectFault}</Alert>
      )}
      <PendingGrimoires
        answerAction={answerInvitationAction}
        grimoires={pending}
      />
      <Grimoires {...grimoires} query={query} />
    </PageWorkspace>
  );
}
