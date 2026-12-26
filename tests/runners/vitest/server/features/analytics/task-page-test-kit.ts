import { taskChanges } from "#tests/runners/vitest/server/features/passages/task-changes-test-kit.ts";
import {
  savedPassage,
  testData,
} from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { MARK } from "./action-rows-test-kit.ts";

interface Page {
  readonly owner: User;
  readonly grimoireId: GrimoireId;
  readonly passageId: Passage["id"];
  readonly ideas: Passage["id"];
  readonly counts: Passage["id"];
  readonly first: Task;
  readonly second: Task;
  readonly version: number;
}

async function page(): Promise<Page> {
  const { owner, grimoire, passageId, change } = await taskChanges();
  const { ideas } = await startingPassages(owner.id, grimoire.id);
  const counts = await savedPassage(owner.id, grimoire.id, {
    name: `${MARK} counts`,
    type: "tally",
  });
  const first = await testData(owner).task(grimoire, `${MARK} first`);
  const second = await testData(owner).task(grimoire, `${MARK} second`);
  const { passage } = await change({ kind: "add", text: `${MARK} third` });
  return {
    owner,
    grimoireId: grimoire.id,
    passageId,
    ideas: ideas.id,
    counts: counts.id,
    first,
    second,
    version: passage?.version ?? 0,
  };
}

export type { Page };
export { page };
