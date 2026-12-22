import type { Route } from "next";
import type { PassageSummary } from "@/components/features/passages/passage-summary.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { PassagePin } from "@/domain/passages/passage-pin-layout.ts";
import type { TallyGrimoire } from "@/domain/tallies/tally.ts";
import { readEssaySummaries } from "@/server/db/features/essays/essay-summary-reads.ts";
import {
  type PinnablePassage,
  readPassages,
} from "@/server/db/features/passages/passage-reads.ts";
import { readGrimoireTasks } from "@/server/db/features/passages/task-reads.ts";
import { readGrimoireTallies } from "@/server/db/features/tallies/tally-reads.ts";
import { readGrimoireZoteroReferences } from "@/server/db/features/zotero/zotero-passage-reads.ts";
import { grimoirePath } from "@/shared/paths/grimoire-path.ts";
import { readWhen } from "@/shared/read-when.ts";

// The pinned lists, in their pinned order.
function pinsOf(passages: readonly PinnablePassage[]): PassagePin[] {
  return passages
    .flatMap(({ id, pin }) => {
      if (pin === undefined) {
        return [];
      }
      return [{ id, ...pin }];
    })
    .sort((left, right) => left.position - right.position)
    .map(({ id, row }) => ({ id, row }));
}

// Every list of the quest with what it holds, one read for each kind of
// content the quest has.
async function readPassageSummaries(
  user: UserId,
  grimoire: GrimoireId,
): Promise<{
  readonly passages: PassageSummary[];
  readonly pins: readonly PassagePin[];
  readonly tallies: TallyGrimoire | undefined;
}> {
  const passages = await readPassages(user, grimoire);
  const kinds = new Set(passages.map(({ type }) => type));
  const [tasks, essays, references, tallies] = await Promise.all([
    readWhen(kinds.has("task") || kinds.has("tally"), () =>
      readGrimoireTasks(user, grimoire),
    ),
    readWhen(kinds.has("essay"), () => readEssaySummaries(user, grimoire)),
    readWhen(kinds.has("zotero-collection"), () =>
      readGrimoireZoteroReferences(user, grimoire),
    ),
    readWhen(kinds.has("tally"), () => readGrimoireTallies(user, grimoire)),
  ]);
  const summaries = passages.map(({ pin: _pin, ...list }): PassageSummary => {
    const href: Route = grimoirePath(grimoire, list.id);
    if (list.type === "essay") {
      return { list, href, contents: [], essay: essays?.get(list.id) };
    }
    if (list.type === "zotero-collection") {
      const zotero = references?.get(list.id) ?? [];
      return { list, href, contents: [], zotero };
    }
    return { list, href, contents: tasks?.get(list.id) ?? [] };
  });
  return { passages: summaries, pins: pinsOf(passages), tallies };
}

export { readPassageSummaries };
