import type { Viewport } from "next";
import type { JSX } from "react";
import { z } from "zod";
import { requireUser } from "@/auth/current-user.ts";
import { EditablePassage } from "@/components/editable-passage.tsx";
import { EssayPage } from "@/components/essay/essay-page.tsx";
import { ExportPage } from "@/components/essay/export-page.tsx";
import { ParagraphEditor } from "@/components/essay/paragraph-editor.tsx";
import { GrimoireOverview } from "@/components/grimoire-folio.tsx";
import { GrimoireMembers } from "@/components/grimoire-members.tsx";
import { GrimoirePanel } from "@/components/grimoire-panel.tsx";
import { GrimoireSidePanel } from "@/components/grimoire-side-panel.tsx";
import type { NewPassageZotero } from "@/components/new-passage-zotero.ts";
import { PageNotFound } from "@/components/ui/page-not-found.tsx";
import { PageWorkspace } from "@/components/ui/page-workspace.tsx";
import { ZoteroPassagePage } from "@/components/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/components/zotero/zotero-setup.tsx";
import { userMessage } from "@/errors/app-error.ts";
import {
  type EssayAddress,
  readEssayExport,
  readEssayOutline,
  readParagraphEditor,
} from "@/essays/essay-store.ts";
import { readEssayTools } from "@/essays/essay-word-store.ts";
import {
  type ParagraphTarget,
  parseParagraphTarget,
} from "@/essays/paragraph.ts";
import { listGrimoirePeople } from "@/grimoires/membership-store.ts";
import { type Grimoire, getGrimoire } from "@/grimoires/store.ts";
import type { GrimoireId, UserId } from "@/ids.ts";
import { readGrimoireToday } from "@/passages/date-store.ts";
import type { PassageId } from "@/passages/passage.ts";
import { readMoveGrimoires } from "@/passages/passage-move-choices.ts";
import { readPassagePins } from "@/passages/passage-pin-store.ts";
import type { Passage } from "@/passages/passage-store.ts";
import { readSpellsNow } from "@/passages/spell-store.ts";
import { grimoirePath } from "@/routes.ts";
import { readGrimoireSection } from "@/server/views/grimoires/grimoire-section.ts";
import { readPassageSummaries } from "@/server/views/grimoires/passage-summary.ts";
import { readGrimoireTallies } from "@/tallies/tally-store.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/ui/copy/grimoire-overview.ts";
import { readZoteroSetup } from "@/zotero/zotero-connection.ts";
import { readZoteroPassage } from "@/zotero/zotero-passage-store.ts";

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
  { quest, title }: { readonly quest: string; readonly title: string },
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
      quest={quest}
      title={title}
      back={grimoirePath(address.questId)}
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
    const view = await readEssayTools(user, address);
    if (view !== undefined) {
      return { address, view };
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
      { quest: name, title: list.name },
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
