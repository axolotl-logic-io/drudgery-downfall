// The parts of a grimoire's page, for a test to check what a write saved as
// its user sees it. Each reads the page, as the site does, and gives one part.

import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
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

type SectionOf<Kind extends GrimoireSection["kind"]> = Extract<
  GrimoireSection,
  { kind: Kind }
>;

async function sectionAt(
  user: UserId,
  grimoireId: GrimoireId,
  section: GrimoireView["section"],
  isCiting = false,
): Promise<GrimoireSection | undefined> {
  const view = { section, citing: isCiting };
  return (await readGrimoirePage(user, grimoireId, view))?.section;
}

async function overviewOf(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<SectionOf<"overview"> | undefined> {
  const section = await sectionAt(user, grimoireId, "overview");
  if (section?.kind !== "overview") {
    return undefined;
  }
  return section;
}

async function essayAt(
  user: UserId,
  { grimoireId, essayId }: EssayAddress,
  isCiting?: boolean,
): Promise<SectionOf<"essay"> | undefined> {
  const section = await sectionAt(user, grimoireId, essayId, isCiting);
  if (section?.kind !== "essay") {
    return undefined;
  }
  return section;
}

// Every passage of the grimoire as its folio shows it. Undefined when the
// grimoire isn't open to user.
async function readPassageSummaries(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<SectionOf<"overview">["folio"] | undefined> {
  return (await overviewOf(user, grimoireId))?.folio;
}

async function readGrimoireTallies(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<TallyGrimoire | undefined> {
  return (await readPassageSummaries(user, grimoireId))?.tallies;
}

async function readPassages(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<Passage[]> {
  const overview = await overviewOf(user, grimoireId);
  return overview?.folio.passages.map(({ passage }) => passage) ?? [];
}

// The Tasks and Ideas passages that a test's grimoire starts with.
async function startingPassages(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<{ readonly tasks: Passage; readonly ideas: Passage }> {
  const [tasks, ideas] = await readPassages(user, grimoireId);
  requireTestCondition(
    tasks !== undefined && ideas !== undefined,
    "The grimoire has no Tasks and Ideas passages",
  );
  return { tasks, ideas };
}

async function readGrimoirePassage(
  user: UserId,
  grimoireId: GrimoireId,
  passageId: PassageId,
): Promise<Passage | undefined> {
  const section = await sectionAt(user, grimoireId, passageId);
  if (section === undefined || !("passage" in section)) {
    return undefined;
  }
  return section.passage;
}

// The tasks on the passage's own page.
async function readTasksNow(
  user: UserId,
  grimoireId: GrimoireId,
  passageId: PassageId,
): Promise<readonly Task[]> {
  const section = await sectionAt(user, grimoireId, passageId);
  if (section?.kind !== "list") {
    return [];
  }
  return section.contents;
}

// The tasks on Overview, by the passages that have any.
async function readGrimoireTasks(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<ReadonlyMap<PassageId, readonly Task[]>> {
  const overview = await overviewOf(user, grimoireId);
  return new Map(
    overview?.folio.passages.flatMap(({ passage, content }) => {
      if (content.kind !== "list" || content.contents.length === 0) {
        return [];
      }
      return [[passage.id, content.contents]];
    }),
  );
}

// The grimoires that a page's "Move to" offers.
async function readMoveGrimoires(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<readonly MoveGrimoire[]> {
  return (await overviewOf(user, grimoireId))?.moveGrimoires ?? [];
}

async function listGrimoirePeople(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<GrimoirePeople | undefined> {
  const section = await sectionAt(user, grimoireId, "members");
  if (section?.kind !== "members") {
    return undefined;
  }
  return section.people;
}

async function readZoteroPassage(
  user: UserId,
  grimoireId: GrimoireId,
  passageId: PassageId,
): Promise<ZoteroPassage | undefined> {
  const section = await sectionAt(user, grimoireId, passageId);
  if (section?.kind !== "zotero") {
    return undefined;
  }
  return section.zotero;
}

// The references on Overview, by the Zotero passages that have any.
async function readGrimoireZoteroReferences(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<ReadonlyMap<PassageId, readonly ZoteroReferenceSummary[]>> {
  const overview = await overviewOf(user, grimoireId);
  return new Map(
    overview?.folio.passages.flatMap(({ passage, content }) => {
      if (content.kind !== "zotero" || content.references.length === 0) {
        return [];
      }
      return [[passage.id, content.references]];
    }),
  );
}

async function readEssayOutline(
  user: UserId,
  address: EssayAddress,
): Promise<EssayOutline> {
  const section = await essayAt(user, address);
  if (section === undefined) {
    return { nodes: [], previews: {}, lastEdited: undefined, wordGoal: null };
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
  return essayTools(section.essay);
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
  grimoireId: GrimoireId,
): Promise<ReadonlyMap<PassageId, ReturnType<typeof outlineSummary>>> {
  const overview = await overviewOf(user, grimoireId);
  return new Map(
    overview?.folio.passages.flatMap(({ passage, content }) => {
      if (content.kind !== "essay") {
        return [];
      }
      return [[passage.id, content.essay]];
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
