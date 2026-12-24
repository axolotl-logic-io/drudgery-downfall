// An owner's first passage, and changes to its tasks.
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../../../../shared/test-database/data-test-kit.ts";
import { startingPassages } from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";

// Change makes one change to the passage as its owner, and answers with the
// passage after it.
async function taskChanges(): Promise<{
  readonly owner: User;
  readonly grimoire: Grimoire;
  readonly passageId: PassageId;
  readonly change: (
    body: Parameters<typeof writeAndReadPassage>[3],
  ) => ReturnType<typeof writeAndReadPassage>;
}> {
  const owner = await testUser();
  const grimoire = await testData(owner).grimoire();
  const { tasks } = await startingPassages(owner.id, grimoire.id);
  const { id: passageId } = tasks;
  function change(
    body: Parameters<typeof writeAndReadPassage>[3],
  ): ReturnType<typeof writeAndReadPassage> {
    return writeAndReadPassage(owner.id, grimoire.id, passageId, body);
  }
  return { owner, grimoire, passageId, change };
}

type Changes = Awaited<ReturnType<typeof taskChanges>>;
type Change = Parameters<Changes["change"]>[0];

// Saves the change, and answers its version with the passage's tasks.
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

// A passage with Mix, Proof and Bake.
async function threeTasks(): Promise<
  Changes & { readonly mix: Task; readonly proof: Task; readonly bake: Task }
> {
  const changes = await taskChanges();
  await savedChange(changes, { kind: "add", text: "Mix" });
  await savedChange(changes, { kind: "add", text: "Proof", cadence: "daily" });
  const added = await savedChange(changes, { kind: "add", text: "Bake" });
  const [mix, proof, bake] = added.tasks;
  requireTestCondition(
    mix !== undefined && proof !== undefined && bake !== undefined,
    "Missing tasks",
  );
  return { ...changes, mix, proof, bake };
}

export { savedChange, taskChanges, threeTasks };
