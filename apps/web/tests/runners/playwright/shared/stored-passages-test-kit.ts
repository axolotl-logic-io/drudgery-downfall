import type { User } from "@/domain/features/accounts/user.ts";
import type {
  NamedPassageSettings,
  Passage,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { requireTestCondition } from "../../../shared/condition-test-kit.ts";
import {
  savedPassage,
  writeAndReadPassage,
} from "../../../shared/test-database/data-test-kit.ts";

// A new passage in the grimoire, pinned on its Overview after the others.
async function pinnedPassage(
  owner: User,
  grimoireId: GrimoireId,
  settings: NamedPassageSettings,
): Promise<Passage> {
  const passage = await savedPassage(owner.id, grimoireId, settings);
  const pinned = await pinPassage(owner.id, grimoireId, passage.id, true);
  requireTestCondition(pinned === "saved", "The passage was not pinned");
  return passage;
}

// A new passage that holds one task.
async function taskPassage(
  owner: User,
  grimoireId: GrimoireId,
  name: string,
  task: string,
): Promise<Passage> {
  const passage = await savedPassage(owner.id, grimoireId, {
    name,
    type: "task",
  });
  const added = await writeAndReadPassage(owner.id, grimoireId, passage.id, {
    kind: "add",
    text: task,
  });
  requireTestCondition(added.kind === "saved", "The task was not saved");
  return passage;
}

export { pinnedPassage, taskPassage };
