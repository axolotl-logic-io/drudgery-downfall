import type { Viewport } from "next";
import type { JSX } from "react";
import { z } from "zod";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { EssayPage } from "@/components/features/essays/essay-page.tsx";
import { ExportPage } from "@/components/features/essays/export-page.tsx";
import { ParagraphPage } from "@/components/features/essays/paragraph-page.tsx";
import {
  type GrimoireDestination,
  grimoireDestination,
} from "@/components/features/grimoires/grimoire-destination.ts";
import { GrimoireOverview } from "@/components/features/grimoires/grimoire-folio.tsx";
import { GrimoireMembers } from "@/components/features/grimoires/grimoire-members.tsx";
import { GrimoirePanel } from "@/components/features/grimoires/grimoire-panel.tsx";
import { GrimoireSidePanel } from "@/components/features/grimoires/grimoire-side-panel.tsx";
import type { NewPassageZotero } from "@/components/features/grimoires/new-passage-zotero.ts";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireView } from "@/domain/features/grimoires/grimoire-view.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  essayExport,
  essayOutline,
  essayTools,
  paragraphEditor,
} from "@/server/features/essays/essay-view-reads.ts";
import {
  type GrimoirePage as GrimoirePageRead,
  type GrimoireSection,
  readGrimoirePage,
} from "@/server/features/grimoires/grimoire-page-reads.ts";
import { readZoteroSetup } from "@/server/features/zotero/zotero-connection-reads.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { userMessage } from "@/util/shared/app-error.ts";

// What Zotero answered when it sent the owner back to setup or a list.
const ZOTERO_OUTCOME = z.enum(["connected", "failed"]);

const OVERVIEW: GrimoireView = { section: "overview", citing: false };

type SectionOf<Kind extends GrimoireSection["kind"]> = Extract<
  GrimoireSection,
  { kind: Kind }
>;

// Key a new paragraph's editor by its anchor so each new place starts fresh.
function paragraphKey(essayId: PassageId, target: ParagraphTarget): string {
  if ("id" in target) {
    return target.id;
  }
  return `new:${essayId}:${target.after ?? ""}:${target.inside ?? ""}`;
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
  { folio, moveGrimoires }: SectionOf<"overview">,
  zotero: { readonly isSettingUp: boolean; readonly outcome: unknown },
): Promise<JSX.Element> {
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
        pins={folio.pins}
        passages={folio.passages.toSorted(
          (left, right) =>
            Number(left.list.type === "essay") -
            Number(right.list.type === "essay"),
        )}
        tallies={folio.tallies}
        newPassageZotero={
          await newPassageSetup(user, quest, zotero.isSettingUp, zotero.outcome)
        }
      />
    </PageWorkspace>
  );
}

function essayPage(
  user: UserId,
  questId: GrimoireId,
  { passage, essay }: SectionOf<"essay">,
  { target, exporting }: GrimoireDestination,
): JSX.Element {
  const { id: essayId, name: title } = passage;
  const address = { questId, essayId };
  if (exporting) {
    return <ExportPage key={essayId} essay={essayExport(title, essay)} />;
  }
  let view: ReturnType<typeof paragraphEditor>;
  if (target !== undefined) {
    view = paragraphEditor(essay, target);
  }
  const outline = view === undefined && (
    <EssayPage
      key={essayId}
      address={address}
      viewer={user}
      outline={essayOutline(essay)}
    />
  );
  if (target === undefined) {
    return <>{outline}</>;
  }
  return (
    <ParagraphPage
      key={paragraphKey(essayId, target)}
      address={address}
      title={title}
      target={target}
      view={view}
    >
      {outline}
    </ParagraphPage>
  );
}

function panelEssay(
  questId: GrimoireId,
  section: GrimoireSection,
): Parameters<typeof GrimoirePanel>[0]["essay"] {
  if (section.kind !== "essay") {
    return undefined;
  }
  const { passage, essay } = section;
  return {
    address: { questId, essayId: passage.id },
    view: essayTools(passage, essay),
    notes: essay.notes,
  };
}

// The page that the address opens. A section whose passage is gone, or never
// was in the grimoire, opens Overview, which takes one more read.
async function readDestination(
  user: UserId,
  grimoireId: string,
  { view }: GrimoireDestination,
): Promise<GrimoirePageRead | undefined> {
  const page = await readGrimoirePage(user, grimoireId, view);
  if (page?.section.kind !== "missing") {
    return page;
  }
  return await readGrimoirePage(user, grimoireId, OVERVIEW);
}

async function sectionContent(
  user: UserId,
  { grimoire, section }: GrimoirePageRead,
  destination: GrimoireDestination,
  zoteroOutcome: unknown,
): Promise<JSX.Element | undefined> {
  const { id: questId } = grimoire;
  if (section.kind === "overview") {
    return await overviewOf(user, grimoire, section, {
      isSettingUp: destination.settingUpZotero,
      outcome: zoteroOutcome,
    });
  }
  if (section.kind === "members" && section.people !== undefined) {
    return (
      <GrimoireMembers viewer={user} people={section.people} quest={grimoire} />
    );
  }
  if (section.kind === "essay") {
    return essayPage(user, questId, section, destination);
  }
  if (section.kind === "zotero" && section.zotero !== undefined) {
    return (
      <ZoteroPassagePage
        key={section.passage.id}
        questId={questId}
        zotero={section.zotero}
        owner={grimoire.sharing.kind !== "joined"}
      />
    );
  }
  if (section.kind === "list") {
    return (
      <EditablePassage
        key={section.passage.id}
        view="page"
        questId={questId}
        list={section.passage}
        contents={section.contents}
        moveGrimoires={section.moveGrimoires}
        tallies={section.tallies}
      />
    );
  }
  return undefined;
}

// Keep grimoire editors and dialogs within the viewport when the keyboard opens.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default async function GrimoirePage({
  params,
  searchParams,
}: PageProps<"/grimoires/[grimoireId]">): Promise<JSX.Element> {
  const [{ grimoireId }, query, { id: user }] = await Promise.all([
    params,
    searchParams,
    requireUser(),
  ]);
  const { zotero: zoteroOutcome } = query;
  const destination = grimoireDestination(query);
  const page = await readDestination(user, grimoireId, destination);
  if (page === undefined) {
    return <PageNotFound message={userMessage("not-found")} />;
  }
  const { id: questId } = page.grimoire;
  return (
    <GrimoireSidePanel
      labels={GRIMOIRE_OVERVIEW_COPY.panel}
      panel={
        <GrimoirePanel
          questId={questId}
          essay={panelEssay(questId, page.section)}
        />
      }
    >
      <Stack data-grimoire-workspace="" gap={4} className="flex-1">
        {await sectionContent(user, page, destination, zoteroOutcome)}
      </Stack>
    </GrimoireSidePanel>
  );
}
