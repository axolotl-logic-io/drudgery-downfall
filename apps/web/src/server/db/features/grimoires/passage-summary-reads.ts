import type { Route } from "next";
import type { PassageSummary } from "@/components/features/passages/passage-summary.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { Passage } from "@/domain/passages/passage.ts";
import type { TallyGrimoire } from "@/domain/tallies/tally.ts";
import { readEssaySummary } from "@/server/db/features/essays/essay-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { readTasksNow } from "@/server/db/features/passages/task-reads.ts";
import { readGrimoireTallies } from "@/server/db/features/tallies/tally-reads.ts";
import { readZoteroReferences } from "@/server/db/features/zotero/zotero-passage-reads.ts";
import { grimoirePath } from "@/shared/paths/grimoire-path.ts";

async function readPassageSummary(
  user: UserId,
  questId: GrimoireId,
  list: Passage,
): Promise<PassageSummary> {
  const href: Route = grimoirePath(questId, list.id);
  if (list.type === "essay") {
    return {
      list,
      href,
      contents: [],
      essay: await readEssaySummary(user, questId, list.id),
    };
  }
  if (list.type === "zotero-collection") {
    const zotero = await readZoteroReferences(user, questId, list.id);
    return { list, href, contents: [], zotero };
  }
  return {
    list,
    href,
    contents: await readTasksNow(user, questId, list.id),
  };
}

async function readPassageSummaries(
  user: UserId,
  grimoire: GrimoireId,
): Promise<{
  readonly passages: PassageSummary[];
  readonly tallies: TallyGrimoire | undefined;
}> {
  const passages = await readPassages(user, grimoire);
  let tallies: Promise<TallyGrimoire | undefined> | undefined;
  if (passages.some(({ type }) => type === "tally")) {
    tallies = readGrimoireTallies(user, grimoire);
  }
  const [summaries, totals] = await Promise.all([
    Promise.all(
      passages.map((passage) => readPassageSummary(user, grimoire, passage)),
    ),
    tallies,
  ]);
  return { passages: summaries, tallies: totals };
}

export { readPassageSummaries, readPassageSummary };
