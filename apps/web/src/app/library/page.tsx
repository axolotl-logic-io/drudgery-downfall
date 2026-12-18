import type { Metadata } from "next";
import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/grimoires/membership-actions.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { Library } from "@/client/features/library/library.tsx";
import { PendingGrimoires } from "@/client/features/grimoires/pending-grimoires.tsx";
import {
  PageWorkspace,
  WorkspaceContent,
} from "@/shared/presentation/ui/page-workspace.tsx";
import { readLibrary } from "@/server/views/grimoires/library-reads.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";

export const metadata: Metadata = { title: LIBRARY_COPY.title };

export default async function LibraryPage({
  searchParams,
}: PageProps<"/library">): Promise<JSX.Element> {
  const [{ q }, user] = await Promise.all([searchParams, requireUser()]);
  let query = "";
  if (typeof q === "string") {
    query = q.trim();
  } else if (q !== undefined) {
    query = q[0]?.trim() ?? "";
  }
  const { pending, ...library } = await readLibrary(user.id, query);
  return (
    <PageWorkspace>
      <WorkspaceContent>
        <PendingGrimoires answer={answerInvitationAction} quests={pending} />
        <Library {...library} query={query} />
      </WorkspaceContent>
    </PageWorkspace>
  );
}
