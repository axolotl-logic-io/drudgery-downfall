import type { Metadata } from "next";
import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/quests/membership-actions.ts";
import { requireUser } from "@/auth/current-user.ts";
import { PendingQuests } from "@/components/pending-quests.tsx";
import { QuestFinder } from "@/components/quest-finder.tsx";
import {
  PageWorkspace,
  WorkspaceContent,
} from "@/components/ui/page-workspace.tsx";
import { listPendingQuests } from "@/quests/membership-store.ts";
import { finderQuests } from "@/quests/quest-finder-entries.ts";
import {
  readFinderTime,
  readQuestEntries,
} from "@/quests/quest-index-store.ts";
import { searchTasks } from "@/tasks/task-search-store.ts";
import { QUESTS_COPY } from "@/ui/copy/quests.ts";

// The one value of a search parameter, or "" without one.
function single(value: string | string[] | undefined): string {
  if (typeof value === "string") {
    return value;
  }
  return value?.[0] ?? "";
}

export const metadata: Metadata = { title: QUESTS_COPY.title };

// Invitations waiting for an answer, then a finder over every quest open
// to the user and their tasks. The address keeps the search and browse view.
export default async function QuestsPage({
  searchParams,
}: PageProps<"/quests">): Promise<JSX.Element> {
  const [{ q, view }, user] = await Promise.all([searchParams, requireUser()]);
  const search = single(q).trim();
  const [entries, pending, found, now] = await Promise.all([
    readQuestEntries(user.id),
    listPendingQuests(user.id),
    searchTasks(user.id, search),
    readFinderTime(user.id),
  ]);
  return (
    <PageWorkspace>
      <WorkspaceContent>
        <PendingQuests answer={answerInvitationAction} quests={pending} />
        <QuestFinder
          found={found}
          allQuests={single(view) === "all"}
          quests={finderQuests(entries, now)}
          search={search}
        />
      </WorkspaceContent>
    </PageWorkspace>
  );
}
