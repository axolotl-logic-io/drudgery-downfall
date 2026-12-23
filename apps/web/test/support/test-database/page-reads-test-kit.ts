// The parts of a grimoire's page, for a test to check what a write saved as
// its user sees it. Each reads the page, as the site does, and gives one part.
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayExport } from "@/domain/features/essays/essay-export.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { EssayOutline } from "@/domain/features/essays/essay-outline.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import type {
  ParagraphEditorView,
  ParagraphTarget,
} from "@/domain/features/essays/paragraph.ts";
import type { GrimoireView } from "@/domain/features/grimoires/grimoire-view.ts";
import type { GrimoirePeople } from "@/domain/features/grimoires/membership.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import type {
  ZoteroPassage,
  ZoteroReferenceSummary,
} from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  essayExport,
  essayOutline,
  essayTools,
  paragraphEditor,
} from "@/server/features/essays/essay-view-reads.ts";
import {
  type GrimoireSection,
  readGrimoirePage,
} from "@/server/features/grimoires/grimoire-page-reads.ts";
import type { outlineSummary } from "@/util/features/essays/outline.ts";
import { requireTestCondition } from "../test-condition.ts";

type SectionOf<Kind extends GrimoireSection["kind"]> = Extract<
  GrimoireSection,
  { kind: Kind }
>;

async function sectionAt(
  user: UserId,
  questId: GrimoireId,
  section: GrimoireView["section"],
  isCiting = false,
): Promise<GrimoireSection | undefined> {
  const view = { section, citing: isCiting };
  return (await readGrimoirePage(user, questId, view))?.section;
}

async function overviewOf(
  user: UserId,
  questId: GrimoireId,
): Promise<SectionOf<"overview"> | undefined> {
  const section = await sectionAt(user, questId, "overview");
  if (section?.kind !== "overview") {
    return undefined;
  }
  return section;
}

async function essayAt(
  user: UserId,
  { questId, essayId }: EssayAddress,
  isCiting?: boolean,
): Promise<SectionOf<"essay"> | undefined> {
  const section = await sectionAt(user, questId, essayId, isCiting);
  if (section?.kind !== "essay") {
    return undefined;
  }
  return section;
}

// Every passage of the grimoire as its folio shows it. Undefined when the
// grimoire isn't open to user.
async function readPassageSummaries(
  user: UserId,
  questId: GrimoireId,
): Promise<SectionOf<"overview">["folio"] | undefined> {
  return (await overviewOf(user, questId))?.folio;
}

async function readGrimoireTallies(
  user: UserId,
  questId: GrimoireId,
): Promise<TallyGrimoire | undefined> {
  return (await readPassageSummaries(user, questId))?.tallies;
}

async function readPassages(
  user: UserId,
  questId: GrimoireId,
): Promise<Passage[]> {
  const overview = await overviewOf(user, questId);
  return overview?.folio.passages.map(({ list }) => list) ?? [];
}

// The Tasks and Ideas passages that a test's quest starts with.
async function startingPassages(
  user: UserId,
  questId: GrimoireId,
): Promise<{ readonly tasks: Passage; readonly ideas: Passage }> {
  const [tasks, ideas] = await readPassages(user, questId);
  requireTestCondition(
    tasks !== undefined && ideas !== undefined,
    "The quest has no Tasks and Ideas passages",
  );
  return { tasks, ideas };
}

async function readGrimoirePassage(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<Passage | undefined> {
  const section = await sectionAt(user, questId, listId);
  if (section === undefined || !("passage" in section)) {
    return undefined;
  }
  return section.passage;
}

// The tasks on the passage's own page.
async function readTasksNow(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<readonly Task[]> {
  const section = await sectionAt(user, questId, listId);
  if (section?.kind !== "list") {
    return [];
  }
  return section.contents;
}

// The tasks on Overview, by the lists that have any.
async function readGrimoireTasks(
  user: UserId,
  questId: GrimoireId,
): Promise<ReadonlyMap<PassageId, readonly Task[]>> {
  const overview = await overviewOf(user, questId);
  return new Map(
    overview?.folio.passages.flatMap(({ list, contents }) => {
      if (contents.length === 0) {
        return [];
      }
      return [[list.id, contents]];
    }),
  );
}

// The grimoires that a page's "Move to" offers.
async function readMoveGrimoires(
  user: UserId,
  questId: GrimoireId,
): Promise<readonly MoveGrimoire[]> {
  return (await overviewOf(user, questId))?.moveGrimoires ?? [];
}

async function listGrimoirePeople(
  user: UserId,
  questId: GrimoireId,
): Promise<GrimoirePeople | undefined> {
  const section = await sectionAt(user, questId, "members");
  if (section?.kind !== "members") {
    return undefined;
  }
  return section.people;
}

async function readZoteroPassage(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<ZoteroPassage | undefined> {
  const section = await sectionAt(user, questId, listId);
  if (section?.kind !== "zotero") {
    return undefined;
  }
  return section.zotero;
}

// The references on Overview, by the Zotero passages that have any.
async function readGrimoireZoteroReferences(
  user: UserId,
  questId: GrimoireId,
): Promise<ReadonlyMap<PassageId, readonly ZoteroReferenceSummary[]>> {
  const overview = await overviewOf(user, questId);
  return new Map(
    overview?.folio.passages.flatMap(({ list, zotero = [] }) => {
      if (zotero.length === 0) {
        return [];
      }
      return [[list.id, zotero]];
    }),
  );
}

async function readEssayOutline(
  user: UserId,
  address: EssayAddress,
): Promise<EssayOutline> {
  const section = await essayAt(user, address);
  if (section === undefined) {
    return { nodes: [], lastEdited: undefined, wordGoal: null };
  }
  return essayOutline(section.essay);
}

async function readEssayExport(
  user: UserId,
  address: EssayAddress,
): Promise<EssayExport | undefined> {
  const section = await essayAt(user, address);
  if (section === undefined) {
    return undefined;
  }
  return essayExport(section.passage.name, section.essay);
}

async function readParagraphEditor(
  user: UserId,
  address: EssayAddress,
  target: ParagraphTarget,
): Promise<ParagraphEditorView | undefined> {
  const section = await essayAt(user, address, true);
  if (section === undefined) {
    return undefined;
  }
  return paragraphEditor(section.essay, target);
}

async function readEssayTools(
  user: UserId,
  address: EssayAddress,
): Promise<EssayToolsView | undefined> {
  const section = await essayAt(user, address);
  if (section === undefined) {
    return undefined;
  }
  return essayTools(section.passage, section.essay);
}

async function readEssayNotes(
  user: UserId,
  address: EssayAddress,
): Promise<readonly EssayNote[]> {
  return (await essayAt(user, address))?.essay.notes ?? [];
}

// The essays' outlines on Overview, by essay.
async function readEssaySummaries(
  user: UserId,
  questId: GrimoireId,
): Promise<ReadonlyMap<PassageId, ReturnType<typeof outlineSummary>>> {
  const overview = await overviewOf(user, questId);
  return new Map(
    overview?.folio.passages.flatMap(({ list, essay }) => {
      if (essay === undefined) {
        return [];
      }
      return [[list.id, essay]];
    }),
  );
}

export {
  listGrimoirePeople,
  readEssayExport,
  readEssayNotes,
  readEssayOutline,
  readEssaySummaries,
  readEssayTools,
  readGrimoirePassage,
  readGrimoireTallies,
  readGrimoireTasks,
  readGrimoireZoteroReferences,
  readMoveGrimoires,
  readParagraphEditor,
  readPassageSummaries,
  readPassages,
  readTasksNow,
  readZoteroPassage,
  startingPassages,
};
