import type { JSX } from "react";
import type { EssayExport } from "@/domain/features/essays/essay-export.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { EssayOutline } from "@/domain/features/essays/essay-outline.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import type { ParagraphEditorView, ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { HabitGoal } from "@/domain/features/streaks/habit-goal.ts";
import type { ZoteroOutcome, ZoteroSetup } from "@/domain/features/zotero/zotero-setup.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { GoalSection } from "@/server/features/goals/goal-page-reads.ts";
import { PASSAGE_KINDS } from "@/shared/constants/passages.ts";
import { goalPath, zoteroSetupPath } from "@/shared/features/goals/goal-path.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { EssayPage } from "@/web/features/essays/essay-page.tsx";
import { EssayPanel } from "@/web/features/essays/essay-panel.tsx";
import { ExportPage } from "@/web/features/essays/export-page.tsx";
import { ParagraphPage } from "@/web/features/essays/paragraph-page.tsx";
import { GoalContents } from "@/web/features/goals/goal-contents.tsx";
import { GoalOverview } from "@/web/features/goals/goal-folio.tsx";
import { GoalMembers } from "@/web/features/goals/goal-members.tsx";
import { GoalWhy } from "@/web/features/goals/goal-why.tsx";
import type { NewPassageZotero } from "@/web/features/goals/new-passage-zotero.ts";
import { EditablePassage } from "@/web/features/passages/editable-passage.tsx";
import { ItemPage } from "@/web/features/passages/item-page.tsx";
import { PassageArrival } from "@/web/features/passages/passage-arrival.tsx";
import { ZoteroPassagePage } from "@/web/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/web/features/zotero/zotero-setup.tsx";

type SectionOf<Kind extends GoalSection["kind"]> = Extract<GoalSection, { kind: Kind }>;

type OverviewSection = SectionOf<"overview"> & {
  /** The steps to add a Zotero List, while someone takes them. */
  readonly zoteroSetup: ZoteroSetup | undefined;
};

/** The goal's page without pins or collections. No address leads to it yet: only stories show it. */
interface ContentsSection {
  readonly kind: "contents";
  readonly folio: Omit<OverviewSection["folio"], "pins">;
  readonly habits: HabitGoal;
  readonly moveGoals: OverviewSection["moveGoals"];
  readonly zoteroSetup: ZoteroSetup | undefined;
}

/** What an essay's address shows: its outline, one of its paragraphs, or the whole text. */
type EssayShown =
  | { readonly kind: "outline"; readonly outline: EssayOutline }
  | {
      readonly kind: "paragraph";
      readonly target: ParagraphTarget;
      readonly view: ParagraphEditorView;
    }
  | {
      /** The outline shows instead of a paragraph that isn't there. */
      readonly kind: "missing-paragraph";
      readonly target: ParagraphTarget;
      readonly outline: EssayOutline;
    }
  | { readonly kind: "export"; readonly essay: EssayExport };

interface EssaySection {
  readonly kind: "essay";
  readonly passage: Passage;
  readonly tools: EssayToolsView;
  readonly notes: readonly EssayNote[];
  readonly shown: EssayShown;
}

type GoalPageSection =
  | ContentsSection
  | EssaySection
  | OverviewSection
  | SectionOf<"item">
  | SectionOf<"list">
  | SectionOf<"members">
  | SectionOf<"zotero">;

interface GoalPageProps {
  readonly viewer: UserId;
  readonly goal: Goal;
  readonly section: GoalPageSection;
  /** How a visit to Zotero ended, just after it. */
  readonly zoteroOutcome: ZoteroOutcome | undefined;
}

function paragraphKey(essayId: PassageId, target: ParagraphTarget): string {
  if ("id" in target) {
    return target.id;
  }
  return ["new", essayId, ...Object.values(target.place)].join(":");
}

function newPassageZotero(
  goal: Goal,
  setup: ZoteroSetup | undefined,
  outcome: ZoteroOutcome | undefined,
): NewPassageZotero | undefined {
  if (goal.sharing.kind === "joined") {
    return undefined;
  }
  return {
    href: zoteroSetupPath(goal.id),
    back: goalPath(goal.id),
    setup: setup && (
      <ZoteroSetupPanel
        goalId={goal.id}
        setup={setup}
        outcome={outcome}
        shared={goal.sharing.kind === "shared"}
      />
    ),
  };
}

function byKind(passages: readonly PassageSummary[]): readonly PassageSummary[] {
  return passages.toSorted(
    (left, right) =>
      PASSAGE_KINDS.indexOf(left.passage.type) - PASSAGE_KINDS.indexOf(right.passage.type),
  );
}

function Contents({
  goal,
  section: { folio, habits, moveGoals, zoteroSetup },
  zoteroOutcome,
}: Omit<GoalPageProps, "section" | "viewer"> & {
  readonly section: ContentsSection;
}): JSX.Element {
  return (
    <PageWorkspace inset="padded">
      <GoalWhy goal={goal} />
      <GoalContents
        goalId={goal.id}
        passages={byKind(folio.passages)}
        habits={habits}
        moveGoals={moveGoals}
        tallies={folio.tallies}
        newPassageZotero={newPassageZotero(goal, zoteroSetup, zoteroOutcome)}
      />
    </PageWorkspace>
  );
}

function Overview({
  goal,
  section: { folio, moveGoals, zoteroSetup },
  zoteroOutcome,
}: Omit<GoalPageProps, "section" | "viewer"> & {
  readonly section: OverviewSection;
}): JSX.Element {
  return (
    <PageWorkspace inset="padded">
      <GoalWhy goal={goal} />
      <GoalOverview
        moveGoals={moveGoals}
        goalId={goal.id}
        pins={folio.pins}
        passages={byKind(folio.passages)}
        tallies={folio.tallies}
        newPassageZotero={newPassageZotero(goal, zoteroSetup, zoteroOutcome)}
      />
    </PageWorkspace>
  );
}

function Essay({
  viewer,
  goal,
  section: { passage, shown },
}: Pick<GoalPageProps, "goal" | "viewer"> & { readonly section: EssaySection }): JSX.Element {
  const { id: essayId } = passage;
  const address = { goalId: goal.id, essayId };
  if (shown.kind === "export") {
    return <ExportPage key={essayId} essay={shown.essay} />;
  }
  const outline = "outline" in shown && (
    <EssayPage key={essayId} address={address} viewer={viewer} outline={shown.outline} />
  );
  if (shown.kind === "outline") {
    return <>{outline}</>;
  }
  return (
    <ParagraphPage
      key={paragraphKey(essayId, shown.target)}
      address={address}
      title={passage.name ?? ""}
      target={shown.target}
      view={shown.kind === "paragraph" ? shown.view : undefined}
    >
      {outline}
    </ParagraphPage>
  );
}

function Section({ viewer, goal, section, zoteroOutcome }: GoalPageProps): JSX.Element {
  const { id: goalId } = goal;
  switch (section.kind) {
    case "overview":
      return <Overview goal={goal} section={section} zoteroOutcome={zoteroOutcome} />;
    case "contents":
      return <Contents goal={goal} section={section} zoteroOutcome={zoteroOutcome} />;
    case "members":
      return <GoalMembers viewer={viewer} people={section.people} goal={goal} />;
    case "essay":
      return <Essay viewer={viewer} goal={goal} section={section} />;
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
    default:
      return section satisfies never;
  }
}

/** A goal, or one of its parts or items. */
function GoalPage(page: GoalPageProps): JSX.Element {
  const { goal, section } = page;
  const content = (
    <Stack gap={4} className="flex-1">
      <PassageArrival />
      <Section {...page} />
    </Stack>
  );
  if (section.kind !== "essay") {
    return content;
  }
  return (
    <EssayPanel
      address={{ goalId: goal.id, essayId: section.passage.id }}
      view={section.tools}
      notes={section.notes}
    >
      {content}
    </EssayPanel>
  );
}

export type { EssayShown, GoalPageSection };
export { GoalPage };
