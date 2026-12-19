import type { Route } from "next";
import { readEssaySummary } from "@/server/reads/essays/essay-reads.ts";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { readSpellsNow } from "@/server/reads/passages/spell-reads.ts";
import { readGrimoireTallies } from "@/server/reads/tallies/tally-reads.ts";
import { readZoteroReferences } from "@/server/reads/zotero/zotero-passage-reads.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import type { TallyGrimoire } from "@/shared/domain/tallies/tally.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";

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
