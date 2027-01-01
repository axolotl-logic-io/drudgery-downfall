import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalView } from "@/domain/features/goals/goal-view.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import { ZOTERO_OUTCOME, type ZoteroOutcome } from "@/domain/features/zotero/zotero-setup.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import type { Translate } from "@/i18n/translate.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  essayExport,
  essayOutline,
  essayTools,
  paragraphEditor,
} from "@/server/features/essays/essay-view-reads.ts";
import {
  type GoalPage as GoalPageRead,
  type GoalSection,
  readGoalPage,
} from "@/server/features/goals/goal-page-reads.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { readZoteroSetup } from "@/server/features/zotero/zotero-connection-reads.ts";
import { PASSAGE_KINDS } from "@/shared/constants/passages.ts";
import { goalPath, zoteroSetupPath } from "@/shared/features/goals/goal-path.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { EssayPage } from "@/web/features/essays/essay-page.tsx";
import { EssayPanel } from "@/web/features/essays/essay-panel.tsx";
import { ExportPage } from "@/web/features/essays/export-page.tsx";
import { ParagraphPage } from "@/web/features/essays/paragraph-page.tsx";
import {
  type GoalDestination,
  goalDestination,
  movedAddress,
  type SearchParameters,
} from "@/web/features/goals/goal-destination.ts";
import { GoalOverview } from "@/web/features/goals/goal-folio.tsx";
import { GoalMembers } from "@/web/features/goals/goal-members.tsx";
import { GoalWhy } from "@/web/features/goals/goal-why.tsx";
import type { NewPassageZotero } from "@/web/features/goals/new-passage-zotero.ts";
import { EditablePassage } from "@/web/features/passages/editable-passage.tsx";
import { ItemPage } from "@/web/features/passages/item-page.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import { PassageArrival } from "@/web/features/passages/passage-arrival.tsx";
import { PageNotFound } from "@/web/features/site/page-not-found.tsx";
import { ZoteroPassagePage } from "@/web/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/web/features/zotero/zotero-setup.tsx";

const OVERVIEW: GoalView = { section: "overview", citing: false };

interface GoalAddress {
  readonly goalId: string;
  /** What the address opens inside the goal: a part, an item, or the members. */
  readonly part?: string;
  readonly query: SearchParameters;
}

type SectionOf<Kind extends GoalSection["kind"]> = Extract<GoalSection, { kind: Kind }>;

function paragraphKey(essayId: PassageId, target: ParagraphTarget): string {
  if ("id" in target) {
    return target.id;
  }
  return ["new", essayId, ...Object.values(target.place)].join(":");
}

async function newPassageSetup(
  user: UserId,
  goal: Goal,
  isSettingUpZotero: boolean,
  outcome: ZoteroOutcome | undefined,
): Promise<NewPassageZotero | undefined> {
  if (goal.sharing.kind === "joined") {
    return undefined;
  }
  let setup: JSX.Element | undefined;
  if (isSettingUpZotero) {
    setup = (
      <ZoteroSetupPanel
        goalId={goal.id}
        setup={await readZoteroSetup(user)}
        outcome={outcome}
        shared={goal.sharing.kind === "shared"}
      />
    );
  }
  return {
    href: zoteroSetupPath(goal.id),
    back: goalPath(goal.id),
    setup,
  };
}

async function overviewOf(
  user: UserId,
  goal: Goal,
  { folio, moveGoals }: SectionOf<"overview">,
  zotero: {
    readonly isSettingUp: boolean;
    readonly outcome: ZoteroOutcome | undefined;
  },
): Promise<JSX.Element> {
  return (
    <PageWorkspace inset="padded">
      <GoalWhy goal={goal} />
      <GoalOverview
        moveGoals={moveGoals}
        goalId={goal.id}
        pins={folio.pins}
        passages={folio.passages.toSorted(
          (left, right) =>
            PASSAGE_KINDS.indexOf(left.passage.type) - PASSAGE_KINDS.indexOf(right.passage.type),
        )}
        tallies={folio.tallies}
        newPassageZotero={await newPassageSetup(user, goal, zotero.isSettingUp, zotero.outcome)}
      />
    </PageWorkspace>
  );
}

function essayPage(
  user: UserId,
  goalId: GoalId,
  { passage, essay }: SectionOf<"essay">,
  { target, exporting }: GoalDestination,
): JSX.Element {
  const { id: essayId } = passage;
  const title = passage.name ?? "";
  const address = { goalId, essayId };
  if (exporting) {
    return <ExportPage key={essayId} essay={essayExport(title, essay)} />;
  }
  const view: ReturnType<typeof paragraphEditor> =
    target === undefined ? undefined : paragraphEditor(essay, target);
  const outline = view === undefined && (
    <EssayPage key={essayId} address={address} viewer={user} outline={essayOutline(essay)} />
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

/** The page at the address, unless what it shows has another address now. */
async function readAddress(
  user: UserId,
  { goalId, part, query }: GoalAddress,
): Promise<{ readonly page: GoalPageRead; readonly destination: GoalDestination } | undefined> {
  const moved = part === undefined ? movedAddress(goalId, query) : undefined;
  if (moved !== undefined) {
    return redirect(moved);
  }
  const destination = goalDestination(part, query);
  if (destination === undefined) {
    return undefined;
  }
  const { view } = destination;
  let page = await readGoalPage(user, goalId, view);
  if (page?.section.kind === "missing") {
    const { labelCollection, movedTo } = page.section;
    if (labelCollection !== null) {
      return redirect(goalPath(page.goal.id, labelCollection));
    }
    if (movedTo !== null) {
      return redirect(goalPath(movedTo, view.section));
    }
    page = await readGoalPage(user, goalId, OVERVIEW);
  }
  return page && { page, destination };
}

async function sectionContent(
  user: UserId,
  { goal, section }: GoalPageRead,
  destination: GoalDestination,
  zoteroOutcome: ZoteroOutcome | undefined,
): Promise<JSX.Element | undefined> {
  const { id: goalId } = goal;
  switch (section.kind) {
    case "overview":
      return await overviewOf(user, goal, section, {
        isSettingUp: destination.settingUpZotero,
        outcome: zoteroOutcome,
      });
    case "members":
      return <GoalMembers viewer={user} people={section.people} goal={goal} />;
    case "essay":
      return essayPage(user, goalId, section, destination);
    case "zotero":
      return (
        <ZoteroPassagePage
          key={section.passage.id}
          goalId={goalId}
          zotero={section.zotero}
          owner={goal.sharing.kind !== "joined"}
          outcome={zoteroOutcome}
        />
      );
    case "list":
      return (
        <EditablePassage
          key={section.passage.id}
          view="page"
          goalId={goalId}
          passage={section.passage}
          contents={section.contents}
          moveGoals={section.moveGoals}
          tallies={section.tallies}
        />
      );
    case "item":
      return (
        <ItemPage
          key={section.item.id}
          goalId={goalId}
          passage={section.passage}
          item={section.item}
          history={section.history}
          today={section.today}
          moveGoals={section.moveGoals}
          tallies={section.tallies}
        />
      );
    case "missing":
      return undefined;
    default:
      return section satisfies never;
  }
}

function titleOf(t: Translate, page: GoalPageRead | undefined): string {
  if (page === undefined) {
    return t("problems.notFoundHeading");
  }
  const { goal, section } = page;
  if (section.kind === "members") {
    return t("goalMembers.heading");
  }
  if (section.kind === "item") {
    return section.item.text;
  }
  return "passage" in section ? passageName(t, section.passage) : goal.name;
}

async function goalMetadata(address: GoalAddress): Promise<Metadata> {
  const { id: user } = await requireUser();
  const found = await readAddress(user, address);
  return pageMetadata((t) => titleOf(t, found?.page));
}

/** A goal, or one of its parts or items: whatever the address names. */
async function goalPage(address: GoalAddress): Promise<JSX.Element> {
  const { id: user } = await requireReviewedUser();
  const found = await readAddress(user, address);
  if (found === undefined) {
    const t = await getTranslations();
    return <PageNotFound message={t("problems.cases.not-found")} />;
  }
  const { page, destination } = found;
  const { goal, section } = page;
  const { zotero } = address.query;
  const zoteroOutcome = ZOTERO_OUTCOME.safeParse(zotero).data;
  const content = (
    <Stack gap={4} className="flex-1">
      <PassageArrival />
      {await sectionContent(user, page, destination, zoteroOutcome)}
    </Stack>
  );
  if (section.kind !== "essay") {
    return content;
  }
  const { passage, essay } = section;
  return (
    <EssayPanel
      address={{ goalId: goal.id, essayId: passage.id }}
      view={essayTools(essay)}
      notes={essay.notes}
    >
      {content}
    </EssayPanel>
  );
}

export { goalMetadata, goalPage };
