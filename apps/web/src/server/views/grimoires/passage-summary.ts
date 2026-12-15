import type { Route } from "next";
import type { PassageSummary } from "@/components/passage-summary.ts";
import { readEssaySummary } from "@/essays/essay-store.ts";
import type { GrimoireId, UserId } from "@/ids.ts";
import { type Passage, readPassages } from "@/passages/passage-store.ts";
import { readSpellsNow } from "@/passages/spell-store.ts";
import { grimoirePath } from "@/routes.ts";
import type { TallyGrimoire } from "@/tallies/tally.ts";
import { readGrimoireTallies } from "@/tallies/tally-store.ts";
import { readZoteroReferences } from "@/zotero/zotero-passage-store.ts";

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
