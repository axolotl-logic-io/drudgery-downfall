import type { Route } from "next";
import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";
import { readEssaySummary } from "@/server/writes/essays/essay-store.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import { type Passage, readPassages } from "@/server/writes/passages/passage-store.ts";
import { readSpellsNow } from "@/server/writes/passages/spell-store.ts";
import { grimoirePath } from "@/shared/domain/routes.ts";
import type { TallyGrimoire } from "@/shared/domain/tallies/tally.ts";
import { readGrimoireTallies } from "@/server/writes/tallies/tally-store.ts";
import { readZoteroReferences } from "@/server/writes/zotero/zotero-passage-store.ts";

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
    contents: await readSpellsNow(user, questId, list.id),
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
