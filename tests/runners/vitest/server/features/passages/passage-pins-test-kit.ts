import { readPassageSummaries } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

// The grimoire's pins, as its Overview reads them for user.
async function readPins(
  user: User,
  grimoireId: GrimoireId,
): Promise<readonly PassagePin[]> {
  return (await readPassageSummaries(user.id, grimoireId))?.pins ?? [];
}

export { readPins };
