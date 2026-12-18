import type { Viewport } from "next";
import type { JSX } from "react";
import { z } from "zod";
import { EssayPage } from "@/client/features/essays/essay-page.tsx";
import { ExportPage } from "@/client/features/essays/export-page.tsx";
import { ParagraphEditor } from "@/client/features/essays/paragraph-editor.tsx";
import { GrimoireOverview } from "@/client/features/grimoires/grimoire-folio.tsx";
import { GrimoireMembers } from "@/client/features/grimoires/grimoire-members.tsx";
import { GrimoireSidePanel } from "@/client/features/grimoires/grimoire-side-panel.tsx";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import { ZoteroPassagePage } from "@/client/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/client/features/zotero/zotero-setup.tsx";
import { requireUser } from "@/server/auth/current-user.ts";
import { readEssayNotes } from "@/server/reads/essays/essay-note-reads.ts";
import {
  readEssayExport,
  readEssayOutline,
  readParagraphEditor,
} from "@/server/reads/essays/essay-reads.ts";
import { readEssayTools } from "@/server/reads/essays/essay-word-reads.ts";
import { getGrimoire } from "@/server/reads/grimoires/grimoire-reads.ts";
import { listGrimoirePeople } from "@/server/reads/grimoires/membership-reads.ts";
import { readGrimoireToday } from "@/server/reads/passages/date-store.ts";
import { readMoveGrimoires } from "@/server/reads/passages/passage-move-choices.ts";
import { readPassagePins } from "@/server/reads/passages/passage-pin-reads.ts";
import { readSpellsNow } from "@/server/reads/passages/spell-reads.ts";
import { readGrimoireTallies } from "@/server/reads/tallies/tally-reads.ts";
import { readZoteroSetup } from "@/server/reads/zotero/zotero-connection-reads.ts";
import { readZoteroPassage } from "@/server/reads/zotero/zotero-passage-reads.ts";
import { GrimoirePanel } from "@/server/views/grimoires/grimoire-panel.tsx";
import { readGrimoireSection } from "@/server/views/grimoires/grimoire-section.ts";
import { readPassageSummaries } from "@/server/views/grimoires/passage-summary.ts";
import { PageNotFound } from "@/server/views/site/page-not-found.tsx";
import { userMessage } from "@/shared/contracts/app-error.ts";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import {
  type ParagraphTarget,
  parseParagraphTarget,
} from "@/shared/presentation/essays/paragraph.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { NewPassageZotero } from "@/shared/presentation/grimoires/new-passage-zotero.ts";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";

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
  needed: boolean,
  read: () => Promise<T>,
): Promise<T> | undefined {
  if (needed) {
    return read();
  }
  return undefined;
}

async function newPassageSetup(
  user: UserId,
  quest: Grimoire,
  showZoteroSetup: boolean,
  outcome: unknown,
): Promise<NewPassageZotero | undefined> {
  if (quest.sharing.kind === "joined") {
    return;
  }
  let setup: JSX.Element | undefined;
  if (showZoteroSetup) {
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
  showZoteroSetup: boolean,
  outcome: unknown,
): Promise<JSX.Element> {
  const questId = quest.id;
  const [folio, pins, moveGrimoires, day, newPassageZotero] = await Promise.all(
    [
      readPassageSummaries(user, questId),
      readPassagePins(user, questId),
      readMoveGrimoires(user, questId),
      readGrimoireToday(user, questId),
      newPassageSetup(user, quest, showZoteroSetup, outcome),
    ],
  );
  return (
    <PageWorkspace inset="quest">
      {quest.startingContext !== undefined && quest.startingContext !== "" && (
        <p className="wrap-anywhere max-w-prose whitespace-pre-line text-muted">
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
        today={day}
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
      return (
        <ExportPage key={address.essayId} address={address} essay={essay} />
      );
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
  const { id: questId, name } = quest;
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
          quest={name}
          back={grimoirePath(questId)}
          zotero={zotero}
          owner={quest.sharing.kind !== "joined"}
        />
      );
    }
    return;
  }
  const [contents, moveGrimoires, tallies, day] = await Promise.all([
    readSpellsNow(user, questId, list.id),
    readMoveGrimoires(user, questId),
    readWhen(list.type === "tally", () => readGrimoireTallies(user, questId)),
    readGrimoireToday(user, questId),
  ]);
  return (
    <EditablePassage
      key={list.id}
      view="page"
      questId={questId}
      list={list}
      contents={contents}
      moveGrimoires={moveGrimoires}
      today={day}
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
      <div
        data-grimoire-workspace=""
        className="flex min-w-0 flex-1 flex-col gap-5"
      >
        {content}
        {current.kind === "members" && people !== undefined && (
          <GrimoireMembers
            viewer={user}
            people={people}
            quest={quest}
            back={grimoirePath(quest.id)}
          />
        )}
      </div>
    </GrimoireSidePanel>
  );
}
