import type { Viewport } from "next";
import type { JSX } from "react";
import { z } from "zod";
import { EssayPage } from "@/components/features/essays/essay-page.tsx";
import { ExportPage } from "@/components/features/essays/export-page.tsx";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import { GrimoireOverview } from "@/components/features/grimoires/grimoire-folio.tsx";
import { GrimoireMembers } from "@/components/features/grimoires/grimoire-members.tsx";
import { GrimoirePanel } from "@/components/features/grimoires/grimoire-panel.tsx";
import { GrimoireSidePanel } from "@/components/features/grimoires/grimoire-side-panel.tsx";
import type { NewPassageZotero } from "@/components/features/grimoires/new-passage-zotero.ts";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import { PageWorkspace } from "@/components/ui/page-workspace.tsx";
import { Stack } from "@/components/ui/stack.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/grimoire-overview.ts";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type { ParagraphTarget } from "@/domain/essays/paragraph.ts";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { Passage, PassageId } from "@/domain/passages/passage.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { readEssayNotes } from "@/server/db/features/essays/essay-note-reads.ts";
import {
  readEssayExport,
  readEssayOutline,
  readParagraphEditor,
} from "@/server/db/features/essays/essay-reads.ts";
import { readEssayTools } from "@/server/db/features/essays/essay-word-reads.ts";
import { getGrimoire } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { readGrimoireSection } from "@/server/db/features/grimoires/grimoire-section-reads.ts";
import { listGrimoirePeople } from "@/server/db/features/grimoires/membership-reads.ts";
import { readPassageSummaries } from "@/server/db/features/grimoires/passage-summary-reads.ts";
import { readMoveGrimoires } from "@/server/db/features/passages/passage-move-reads.ts";
import { readPassagePins } from "@/server/db/features/passages/passage-pin-reads.ts";
import { readTasksNow } from "@/server/db/features/passages/task-reads.ts";
import { readGrimoireTallies } from "@/server/db/features/tallies/tally-reads.ts";
import { readZoteroPassage } from "@/server/db/features/zotero/zotero-passage-reads.ts";
import { readZoteroSetup } from "@/server/zotero/zotero-connection-reads.ts";
import { userMessage } from "@/shared/errors/app-error.ts";
import { grimoirePath } from "@/shared/paths/grimoire-path.ts";
import { parseParagraphTarget } from "@/shared/text/essays/paragraph.ts";

// What Zotero answered when it sent the owner back to setup or a list.
const ZOTERO_OUTCOME = z.enum(["connected", "failed"]);

// Key a new paragraph's editor by its anchor so each new place starts fresh.
function newParagraphKey(essayId: PassageId, target: ParagraphTarget): string {
  if ("id" in target) {
    return `new:${essayId}:`;
  }
  return `new:${essayId}:${target.after ?? ""}:${target.inside ?? ""}`;
}

function readWhen<T>(
  isNeeded: boolean,
  read: () => Promise<T>,
): Promise<T> | undefined {
  if (isNeeded) {
    return read();
  }
  return undefined;
}

async function newPassageSetup(
  user: UserId,
  quest: Grimoire,
  isSettingUpZotero: boolean,
  outcome: unknown,
): Promise<NewPassageZotero | undefined> {
  if (quest.sharing.kind === "joined") {
    return undefined;
  }
  let setup: JSX.Element | undefined;
  if (isSettingUpZotero) {
    setup = (
      <ZoteroSetupPanel
        questId={quest.id}
        setup={await readZoteroSetup(user)}
        outcome={ZOTERO_OUTCOME.safeParse(outcome).data}
        shared={quest.sharing.kind === "shared"}
      />
    );
  }
  return {
    href: grimoirePath(quest.id, "zotero"),
    back: grimoirePath(quest.id),
    setup,
  };
}

async function overviewOf(
  user: UserId,
  quest: Grimoire,
  isSettingUpZotero: boolean,
  outcome: unknown,
): Promise<JSX.Element> {
  const questId = quest.id;
  const [folio, pins, moveGrimoires, newPassageZotero] = await Promise.all([
    readPassageSummaries(user, questId),
    readPassagePins(user, questId),
    readMoveGrimoires(user, questId),
    newPassageSetup(user, quest, isSettingUpZotero, outcome),
  ]);
  return (
    <PageWorkspace inset="quest">
      {quest.startingContext !== undefined && quest.startingContext !== "" && (
        <p className="max-w-prose wrap-anywhere whitespace-pre-line text-muted">
          {quest.startingContext}
        </p>
      )}
      <GrimoireOverview
        moveGrimoires={moveGrimoires}
        questId={quest.id}
        pins={pins}
        passages={folio.passages.sort(
          (left, right) =>
            Number(left.list.type === "essay") -
            Number(right.list.type === "essay"),
        )}
        tallies={folio.tallies}
        newPassageZotero={newPassageZotero}
      />
    </PageWorkspace>
  );
}

interface EssaySelection {
  readonly target: ParagraphTarget | undefined;
  readonly exporting: boolean;
}

async function essayPage(
  address: EssayAddress,
  user: UserId,
  title: string,
  { target, exporting }: EssaySelection,
): Promise<JSX.Element> {
  if (exporting) {
    const essay = await readEssayExport(user, address);
    if (essay !== undefined) {
      return <ExportPage key={address.essayId} essay={essay} />;
    }
  }
  if (target !== undefined) {
    const view = await readParagraphEditor(user, address, target);
    if (view !== undefined) {
      const key = view.current?.id ?? newParagraphKey(address.essayId, target);
      return (
        <ParagraphEditor
          key={key}
          address={address}
          title={title}
          target={target}
          view={view}
        />
      );
    }
  }
  return (
    <EssayPage
      key={address.essayId}
      address={address}
      viewer={user}
      outline={await readEssayOutline(user, address.questId, address.essayId)}
    />
  );
}

async function readPanelEssay(
  user: UserId,
  questId: GrimoireId,
  list: Passage | undefined,
): Promise<Parameters<typeof GrimoirePanel>[0]["essay"]> {
  if (list?.type === "essay") {
    const address = { questId, essayId: list.id };
    const [view, notes] = await Promise.all([
      readEssayTools(user, address),
      readEssayNotes(user, address),
    ]);
    if (view !== undefined) {
      return { address, view, notes };
    }
  }
  return undefined;
}

async function renderPassage(
  user: UserId,
  quest: Grimoire,
  list: Passage,
  essay: EssaySelection,
): Promise<JSX.Element | undefined> {
  const { id: questId } = quest;
  if (list.type === "essay") {
    return await essayPage(
      { questId, essayId: list.id },
      user,
      list.name,
      essay,
    );
  }
  if (list.type === "zotero-collection") {
    const zotero = await readZoteroPassage(user, questId, list.id);
    if (zotero !== undefined) {
      return (
        <ZoteroPassagePage
          key={list.id}
          questId={questId}
          zotero={zotero}
          owner={quest.sharing.kind !== "joined"}
        />
      );
    }
    return undefined;
  }
  const [contents, moveGrimoires, tallies] = await Promise.all([
    readTasksNow(user, questId, list.id),
    readMoveGrimoires(user, questId),
    readWhen(list.type === "tally", () => readGrimoireTallies(user, questId)),
  ]);
  return (
    <EditablePassage
      key={list.id}
      view="page"
      questId={questId}
      list={list}
      contents={contents}
      moveGrimoires={moveGrimoires}
      tallies={tallies}
    />
  );
}

// Keep grimoire editors and dialogs within the viewport when the keyboard opens.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default async function GrimoirePage({
  params,
  searchParams,
}: PageProps<"/grimoires/[grimoireId]">): Promise<JSX.Element> {
  const [
    { grimoireId },
    {
      section,
      zotero: zoteroOutcome,
      paragraph,
      after,
      inside,
      export: exporting,
    },
    viewer,
  ] = await Promise.all([params, searchParams, requireUser()]);
  const user = viewer.id;
  const quest = await getGrimoire(user, grimoireId);
  if (quest === undefined) {
    return <PageNotFound message={userMessage("not-found")} />;
  }
  const current = await readGrimoireSection(user, quest.id, section);
  let list: Passage | undefined;
  let sectionContent: Promise<JSX.Element | undefined> | undefined;
  if (current.kind === "passage") {
    list = current.passage;
    sectionContent = renderPassage(user, quest, list, {
      target: parseParagraphTarget(paragraph, after, inside),
      exporting: exporting === "1",
    });
  } else if (current.kind !== "members") {
    sectionContent = overviewOf(
      user,
      quest,
      current.kind === "zotero",
      zoteroOutcome,
    );
  }
  const [people, content, essayTools] = await Promise.all([
    readWhen(current.kind === "members", () =>
      listGrimoirePeople(user, quest.id),
    ),
    sectionContent,
    readPanelEssay(user, quest.id, list),
  ]);

  return (
    <GrimoireSidePanel
      labels={GRIMOIRE_OVERVIEW_COPY.panel}
      panel={<GrimoirePanel questId={quest.id} essay={essayTools} />}
    >
      <Stack data-grimoire-workspace="" gap={4} className="flex-1">
        {content}
        {current.kind === "members" && people !== undefined && (
          <GrimoireMembers viewer={user} people={people} quest={quest} />
        )}
      </Stack>
    </GrimoireSidePanel>
  );
}
