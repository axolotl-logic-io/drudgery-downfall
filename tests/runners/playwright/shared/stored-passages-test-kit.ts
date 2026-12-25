import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { savedPassage } from "#tests/shared/test-database/data-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type {
  NamedPassageSettings,
  Passage,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";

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

export { pinnedPassage };
