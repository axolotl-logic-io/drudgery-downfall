import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayExport } from "@/domain/features/essays/essay-export.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { EssayOutline } from "@/domain/features/essays/essay-outline.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import type { ParagraphEditorView, ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import type { GoalView } from "@/domain/features/goals/goal-view.ts";
import type { GoalPeople } from "@/domain/features/goals/membership.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { ListPassageKind, Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import type {
  ZoteroPassage,
  ZoteroReferenceSummary,
} from "@/domain/features/zotero/zotero-passage.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import {
  essayExport,
  essayOutline,
  essayTools,
  paragraphEditor,
} from "@/server/features/essays/essay-view-reads.ts";
import { type GoalSection, readGoalPage } from "@/server/features/goals/goal-page-reads.ts";
import type { outlineSummary } from "@/shared/features/essays/outline.ts";

type SectionOf<Kind extends GoalSection["kind"]> = Extract<GoalSection, { kind: Kind }>;

async function sectionAt(
  user: UserId,
  goalId: GoalId,
  section: GoalView["section"],
  isCiting = false,
): Promise<GoalSection | undefined> {
  const view = { section, citing: isCiting };
  return (await readGoalPage(user, goalId, view))?.section;
}

async function overviewOf(
  user: UserId,
  goalId: GoalId,
): Promise<SectionOf<"overview"> | undefined> {
  const section = await sectionAt(user, goalId, "overview");
  if (section?.kind !== "overview") {
    return undefined;
  }
  return section;
}

async function essayAt(
  user: UserId,
  { goalId, essayId }: EssayAddress,
  isCiting?: boolean,
): Promise<SectionOf<"essay"> | undefined> {
  const section = await sectionAt(user, goalId, essayId, isCiting);
  if (section?.kind !== "essay") {
    return undefined;
  }
  return section;
}

async function readPassageSummaries(
  user: UserId,
  goalId: GoalId,
): Promise<SectionOf<"overview">["folio"] | undefined> {
  return (await overviewOf(user, goalId))?.folio;
}

async function readGoalTallies(user: UserId, goalId: GoalId): Promise<TallyGoal | undefined> {
  return (await readPassageSummaries(user, goalId))?.tallies;
}

async function readPassages(user: UserId, goalId: GoalId): Promise<Passage[]> {
  const overview = await overviewOf(user, goalId);
  return overview?.folio.passages.map(({ passage }) => passage) ?? [];
}

/** The collections that every goal has. */
async function startingPassages(
  user: UserId,
  goalId: GoalId,
): Promise<{ readonly habits: Passage; readonly tasks: Passage; readonly tallies: Passage }> {
  const passages = await readPassages(user, goalId);
  function collection(kind: ListPassageKind): Passage {
    const found = passages.find(({ type }) => type === kind);
    requireTestCondition(found !== undefined, `The goal has no ${kind} collection`);
    return found;
  }
  return {
    habits: collection("habit"),
    tasks: collection("task"),
    tallies: collection("tally"),
  };
}

async function readGoalPassage(
  user: UserId,
  goalId: GoalId,
  passageId: PassageId,
): Promise<Passage | undefined> {
  const section = await sectionAt(user, goalId, passageId);
  if (section === undefined || !("passage" in section)) {
    return undefined;
  }
  return section.passage;
}

async function readTasksNow(
  user: UserId,
  goalId: GoalId,
  passageId: PassageId,
): Promise<readonly Task[]> {
  const section = await sectionAt(user, goalId, passageId);
  if (section?.kind !== "list") {
    return [];
  }
  return section.contents;
}

async function readGoalTasks(
  user: UserId,
  goalId: GoalId,
): Promise<ReadonlyMap<PassageId, readonly Task[]>> {
  const overview = await overviewOf(user, goalId);
  return new Map(
    overview?.folio.passages.flatMap(({ passage, content }) => {
      if (content.kind !== "list" || content.contents.length === 0) {
        return [];
      }
      return [[passage.id, content.contents]];
    }),
  );
}

async function readMoveGoals(user: UserId, goalId: GoalId): Promise<readonly MoveGoal[]> {
  return (await overviewOf(user, goalId))?.moveGoals ?? [];
}

async function listGoalPeople(user: UserId, goalId: GoalId): Promise<GoalPeople | undefined> {
  const section = await sectionAt(user, goalId, "members");
  if (section?.kind !== "members") {
    return undefined;
  }
  return section.people;
}

async function readZoteroPassage(
  user: UserId,
  goalId: GoalId,
  passageId: PassageId,
): Promise<ZoteroPassage | undefined> {
  const section = await sectionAt(user, goalId, passageId);
  if (section?.kind !== "zotero") {
    return undefined;
  }
  return section.zotero;
}

async function readGoalZoteroReferences(
  user: UserId,
  goalId: GoalId,
): Promise<ReadonlyMap<PassageId, readonly ZoteroReferenceSummary[]>> {
  const overview = await overviewOf(user, goalId);
  return new Map(
    overview?.folio.passages.flatMap(({ passage, content }) => {
      if (content.kind !== "zotero" || content.references.length === 0) {
        return [];
      }
      return [[passage.id, content.references]];
    }),
  );
}

async function readEssayOutline(user: UserId, address: EssayAddress): Promise<EssayOutline> {
  const section = await essayAt(user, address);
  if (section === undefined) {
    return { nodes: [], previews: {}, lastEdited: undefined, wordGoal: null };
  }
  return essayOutline(section.essay);
}

async function readEssayExport(
  user: UserId,
  address: EssayAddress,
): Promise<EssayExport | undefined> {
  const section = await essayAt(user, address);
  if (section === undefined) {
    return undefined;
  }
  return essayExport(section.passage.name ?? "", section.essay);
}

async function readParagraphEditor(
  user: UserId,
  address: EssayAddress,
  target: ParagraphTarget,
): Promise<ParagraphEditorView | undefined> {
  const section = await essayAt(user, address, true);
  if (section === undefined) {
    return undefined;
  }
  return paragraphEditor(section.essay, target);
}

async function readEssayTools(
  user: UserId,
  address: EssayAddress,
): Promise<EssayToolsView | undefined> {
  const section = await essayAt(user, address);
  if (section === undefined) {
    return undefined;
  }
  return essayTools(section.essay);
}

async function readEssayNotes(user: UserId, address: EssayAddress): Promise<readonly EssayNote[]> {
  return (await essayAt(user, address))?.essay.notes ?? [];
}

async function readEssaySummaries(
  user: UserId,
  goalId: GoalId,
): Promise<ReadonlyMap<PassageId, ReturnType<typeof outlineSummary>>> {
  const overview = await overviewOf(user, goalId);
  return new Map(
    overview?.folio.passages.flatMap(({ passage, content }) => {
      if (content.kind !== "essay") {
        return [];
      }
      return [[passage.id, content.essay]];
    }),
  );
}

export {
  listGoalPeople,
  readEssayExport,
  readEssayNotes,
  readEssayOutline,
  readEssaySummaries,
  readEssayTools,
  readGoalPassage,
  readGoalTallies,
  readGoalTasks,
  readGoalZoteroReferences,
  readMoveGoals,
  readParagraphEditor,
  readPassageSummaries,
  readPassages,
  readTasksNow,
  readZoteroPassage,
  startingPassages,
};
