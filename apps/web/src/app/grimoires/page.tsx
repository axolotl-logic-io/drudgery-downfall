import type { Metadata } from "next";
import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/features/grimoires/membership-actions.ts";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { Grimoires } from "@/components/features/grimoires/grimoires.tsx";
import { PendingGrimoires } from "@/components/features/grimoires/pending-grimoires.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readGrimoiresPage } from "@/server/features/grimoires/grimoires-page-reads.ts";

export const metadata: Metadata = { title: GRIMOIRES_PAGE_COPY.title };

export default async function GrimoiresPage({
  searchParams,
}: PageProps<"/grimoires">): Promise<JSX.Element> {
  const [{ q }, user] = await Promise.all([searchParams, requireUser()]);
  let query = "";
  if (typeof q === "string") {
    query = q.trim();
  } else if (q !== undefined) {
    query = q[0]?.trim() ?? "";
  }
  const { pending, ...grimoires } = await readGrimoiresPage(user.id, query);
  return (
    <PageWorkspace gap={4}>
      <PendingGrimoires answer={answerInvitationAction} quests={pending} />
      <Grimoires {...grimoires} query={query} />
    </PageWorkspace>
  );
}
