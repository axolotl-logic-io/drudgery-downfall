import type { Metadata } from "next";
import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/grimoires/membership-actions.ts";
import { Grimoires } from "@/client/features/grimoires/grimoires.tsx";
import { PendingGrimoires } from "@/client/features/grimoires/pending-grimoires.tsx";
import { requireUser } from "@/server/auth/current-user.ts";
import { readGrimoiresPage } from "@/server/views/grimoires/grimoires-page-reads.ts";
import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
import {
  PageWorkspace,
  WorkspaceContent,
} from "@/shared/presentation/ui/page-workspace.tsx";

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
    <PageWorkspace>
      <WorkspaceContent>
        <PendingGrimoires answer={answerInvitationAction} quests={pending} />
        <Grimoires {...grimoires} query={query} />
      </WorkspaceContent>
    </PageWorkspace>
  );
}
