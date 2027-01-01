import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testData, writeAndReadPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

async function taskChanges(kind: "habits" | "tasks" = "tasks"): Promise<{
  readonly owner: User;
  readonly goal: Goal;
  readonly passageId: PassageId;
  readonly change: (
    body: Parameters<typeof writeAndReadPassage>[3],
  ) => ReturnType<typeof writeAndReadPassage>;
}> {
  const owner = await testUser();
  const goal = await testData(owner).goal();
  const { [kind]: collection } = await startingPassages(owner.id, goal.id);
  const { id: passageId } = collection;
  function change(
    body: Parameters<typeof writeAndReadPassage>[3],
  ): ReturnType<typeof writeAndReadPassage> {
    return writeAndReadPassage(owner.id, goal.id, passageId, body);
  }
  return { owner, goal, passageId, change };
}

type Changes = Awaited<ReturnType<typeof taskChanges>>;
type Change = Parameters<Changes["change"]>[0];

async function savedChange(
  { change }: Pick<Changes, "change">,
  body: Change,
): Promise<{ readonly version: number; readonly tasks: readonly Task[] }> {
  const { passage, kind } = await change(body);
  if (passage === undefined) {
    throw new Error(`The ${body.kind} answered ${kind}`);
  }
  return passage;
}

async function threeTasks(
  kind?: "habits" | "tasks",
): Promise<Changes & { readonly mix: Task; readonly proof: Task; readonly bake: Task }> {
  const changes = await taskChanges(kind);
  await savedChange(changes, { kind: "add", text: "Mix" });
  await savedChange(changes, { kind: "add", text: "Proof" });
  const added = await savedChange(changes, { kind: "add", text: "Bake" });
  const [mix, proof, bake] = added.tasks;
  requireTestCondition(
    mix !== undefined && proof !== undefined && bake !== undefined,
    "Missing tasks",
  );
  return { ...changes, mix, proof, bake };
}

export { savedChange, taskChanges, threeTasks };
