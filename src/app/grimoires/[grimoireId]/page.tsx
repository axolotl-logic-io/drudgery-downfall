import type { Metadata, Viewport } from "next";
import type { JSX } from "react";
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
import { PassageArrival } from "@/components/features/passages/passage-arrival.tsx";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { pageTitle } from "@/copy/shared/site.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireView } from "@/domain/features/grimoires/grimoire-view.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import {
  ZOTERO_OUTCOME,
  type ZoteroOutcome,
} from "@/domain/features/zotero/zotero-setup.ts";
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
  grimoire: Grimoire,
  isSettingUpZotero: boolean,
  outcome: ZoteroOutcome | undefined,
): Promise<NewPassageZotero | undefined> {
  if (grimoire.sharing.kind === "joined") {
    return undefined;
  }
  let setup: JSX.Element | undefined;
  if (isSettingUpZotero) {
    setup = (
      <ZoteroSetupPanel
        grimoireId={grimoire.id}
        setup={await readZoteroSetup(user)}
        outcome={outcome}
        shared={grimoire.sharing.kind === "shared"}
      />
    );
  }
  return {
    href: grimoirePath(grimoire.id, "zotero"),
    back: grimoirePath(grimoire.id),
    setup,
  };
}

async function overviewOf(
  user: UserId,
  grimoire: Grimoire,
  { folio, moveGrimoires }: SectionOf<"overview">,
  zotero: {
    readonly isSettingUp: boolean;
    readonly outcome: ZoteroOutcome | undefined;
  },
): Promise<JSX.Element> {
  return (
    <PageWorkspace inset="padded">
      {grimoire.startingContext !== undefined &&
        grimoire.startingContext !== "" && (
          <p className="max-w-prose wrap-anywhere whitespace-pre-line text-muted">
            {grimoire.startingContext}
          </p>
        )}
      <GrimoireOverview
        moveGrimoires={moveGrimoires}
        grimoireId={grimoire.id}
        pins={folio.pins}
        passages={folio.passages.toSorted(
          (left, right) =>
            Number(left.passage.type === "essay") -
            Number(right.passage.type === "essay"),
        )}
        tallies={folio.tallies}
        newPassageZotero={
          await newPassageSetup(
            user,
            grimoire,
            zotero.isSettingUp,
            zotero.outcome,
          )
        }
      />
    </PageWorkspace>
  );
}

function essayPage(
  user: UserId,
  grimoireId: GrimoireId,
  { passage, essay }: SectionOf<"essay">,
  { target, exporting }: GrimoireDestination,
): JSX.Element {
  const { id: essayId, name: title } = passage;
  const address = { grimoireId, essayId };
  if (exporting) {
    return <ExportPage key={essayId} essay={essayExport(title, essay)} />;
  }
  const view: ReturnType<typeof paragraphEditor> =
    target === undefined ? undefined : paragraphEditor(essay, target);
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
  grimoireId: GrimoireId,
  section: GrimoireSection,
): Parameters<typeof GrimoirePanel>[0]["essay"] {
  if (section.kind !== "essay") {
    return undefined;
  }
  const { passage, essay } = section;
  return {
    address: { grimoireId, essayId: passage.id },
    view: essayTools(essay),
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
  zoteroOutcome: ZoteroOutcome | undefined,
): Promise<JSX.Element | undefined> {
  const { id: grimoireId } = grimoire;
  switch (section.kind) {
    case "overview":
      return await overviewOf(user, grimoire, section, {
        isSettingUp: destination.settingUpZotero,
        outcome: zoteroOutcome,
      });
    case "members":
      return (
        <GrimoireMembers
          viewer={user}
          people={section.people}
          grimoire={grimoire}
        />
      );
    case "essay":
      return essayPage(user, grimoireId, section, destination);
    case "zotero":
      return (
        <ZoteroPassagePage
          key={section.passage.id}
          grimoireId={grimoireId}
          zotero={section.zotero}
          owner={grimoire.sharing.kind !== "joined"}
          outcome={zoteroOutcome}
        />
      );
    case "list":
      return (
        <EditablePassage
          key={section.passage.id}
          view="page"
          grimoireId={grimoireId}
          passage={section.passage}
          contents={section.contents}
          moveGrimoires={section.moveGrimoires}
          tallies={section.tallies}
        />
      );
    // readDestination opens Overview instead.
    case "missing":
      return undefined;
    default:
      return section satisfies never;
  }
}

// What the browser's tab calls the page: the passage it shows, its members, or
// the grimoire. Someone the grimoire isn't open to learns no name.
function titleOf(page: GrimoirePageRead | undefined): string {
  if (page === undefined) {
    return PROBLEMS_COPY.notFoundHeading;
  }
  const { grimoire, section } = page;
  if (section.kind === "members") {
    return GRIMOIRE_MEMBERS_COPY.heading;
  }
  return "passage" in section ? section.passage.name : grimoire.name;
}

// Asks for the same page as GrimoirePage does, so Next answers both from one
// read.
export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/grimoires/[grimoireId]">): Promise<Metadata> {
  const [{ grimoireId }, query, { id: user }] = await Promise.all([
    params,
    searchParams,
    requireUser(),
  ]);
  const page = await readDestination(
    user,
    grimoireId,
    grimoireDestination(query),
  );
  return { title: pageTitle(titleOf(page)) };
}

// Keep grimoire editors and dialogs within the viewport when the keyboard
// opens.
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
  // How connecting Zotero went, when it sent the owner back to setup or a
  // passage.
  const { zotero } = query;
  const zoteroOutcome = ZOTERO_OUTCOME.safeParse(zotero).data;
  const destination = grimoireDestination(query);
  const page = await readDestination(user, grimoireId, destination);
  if (page === undefined) {
    return <PageNotFound message={userMessage("not-found")} />;
  }
  const { grimoire } = page;
  return (
    <GrimoireSidePanel
      labels={GRIMOIRE_OVERVIEW_COPY.panel}
      panel={
        <GrimoirePanel
          grimoireId={grimoire.id}
          essay={panelEssay(grimoire.id, page.section)}
        />
      }
    >
      <Stack gap={4} className="flex-1">
        <PassageArrival />
        {await sectionContent(user, page, destination, zoteroOutcome)}
      </Stack>
    </GrimoireSidePanel>
  );
}
