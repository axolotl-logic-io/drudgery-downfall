import type { GoalView } from "@/domain/features/goals/goal-view.ts";
import type { ListPassageKind, Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { type GoalSection, readGoalPage } from "@/server/features/goals/goal-page-reads.ts";
import { requireCondition } from "./require-condition.ts";

type SectionOf<Kind extends GoalSection["kind"]> = Extract<GoalSection, { kind: Kind }>;

async function sectionAt(
  user: UserId,
  goalId: GoalId,
  section: GoalView["section"],
): Promise<GoalSection | undefined> {
  return (await readGoalPage(user, goalId, { section }))?.section;
}

async function overviewOf(
  user: UserId,
  goalId: GoalId,
): Promise<SectionOf<"contents"> | undefined> {
  const section = await sectionAt(user, goalId, "overview");
  if (section?.kind !== "contents") {
    return undefined;
  }
  return section;
}

async function readPassages(user: UserId, goalId: GoalId): Promise<Passage[]> {
  const overview = await overviewOf(user, goalId);
  return overview?.folio.map(({ passage }) => passage) ?? [];
}

/** The collections that every goal has. */
async function startingPassages(
  user: UserId,
  goalId: GoalId,
): Promise<{ readonly habits: Passage; readonly tasks: Passage }> {
  const passages = await readPassages(user, goalId);
  function collection(kind: ListPassageKind): Passage {
    const found = passages.find(({ type }) => type === kind);
    requireCondition(found !== undefined, `The goal has no ${kind} collection`);
    return found;
  }
  return {
    habits: collection("habit"),
    tasks: collection("task"),
  };
}

async function readTasksNow(
  user: UserId,
  goalId: GoalId,
  passageId: PassageId,
): Promise<readonly Task[]> {
  return (await readGoalTasks(user, goalId)).get(passageId) ?? [];
}

async function readGoalTasks(
  user: UserId,
  goalId: GoalId,
): Promise<ReadonlyMap<PassageId, readonly Task[]>> {
  const overview = await overviewOf(user, goalId);
  return new Map(
    overview?.folio.flatMap(({ passage, content }) => {
      if (content.kind !== "list" || content.contents.length === 0) {
        return [];
      }
      return [[passage.id, content.contents]];
    }),
  );
}

export { readGoalTasks, readPassages, readTasksNow, startingPassages };
