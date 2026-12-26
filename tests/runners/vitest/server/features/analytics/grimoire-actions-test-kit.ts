import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { MARKED } from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface Place {
  readonly owner: User;
  readonly member: User;
  readonly outsider: User;
  readonly grimoireId: GrimoireId;
}

interface Case {
  readonly does: string;
  readonly action: ActionName;
  readonly run: (place: Place) => Promise<unknown>;
}

function start(name: string, motivation = ""): Promise<unknown> {
  return startGrimoireAction({
    submissionId: crypto.randomUUID(),
    name,
    motivation,
  });
}

function rename(grimoireId: string, name: string): Promise<unknown> {
  return renameGrimoireAction(formOf({ grimoireId, name }));
}

async function place(): Promise<Place> {
  const [{ owner, member, grimoire }, outsider] = await Promise.all([
    sharedGrimoire(MARKED),
    testUser(),
  ]);
  await signIn(owner);
  return { owner, member, outsider, grimoireId: grimoire.id };
}

export type { Case, Place };
export { place, rename, start };
