// What a grimoire's page and its header show, read in one statement: the
// grimoire, the passage that is open, and the content of the section. Each
// kind of content has its column and its parser in its own feature's file.
import { and, eq, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireView } from "@/domain/features/grimoires/grimoire-view.ts";
import type { GrimoirePeople } from "@/domain/features/grimoires/membership.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  type EssayContent,
  essayContentColumn,
  toEssayContent,
} from "@/server/db/features/essays/essay-content-reads.ts";
import {
  GRIMOIRE_COLUMNS,
  toGrimoires,
} from "@/server/db/features/grimoires/grimoire-reads.ts";
import { SHARING_COLUMNS } from "@/server/db/features/grimoires/grimoire-sharing.ts";
import {
  peopleColumn,
  toGrimoirePeople,
} from "@/server/db/features/grimoires/membership-reads.ts";
import {
  type Folio,
  folioColumns,
  toFolio,
} from "@/server/db/features/grimoires/passage-summary-reads.ts";
import {
  movesColumn,
  toMoveChoices,
} from "@/server/db/features/passages/passage-move-reads.ts";
import { toPassage } from "@/server/db/features/passages/passage-reads.ts";
import {
  tasksColumn,
  toTasks,
} from "@/server/db/features/passages/task-reads.ts";
import {
  tallyColumn,
  toTallies,
} from "@/server/db/features/tallies/tally-reads.ts";
import {
  toZoteroPassage,
  zoteroColumn,
} from "@/server/db/features/zotero/zotero-passage-reads.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import { secondsToMidnight } from "@/server/db/shared/grimoire-read-cache.ts";
import { dateInTimeZone } from "@/server/db/shared/grimoire-today.ts";
import { jsonObject } from "@/server/db/shared/json-columns.ts";
import {
  grimoireOpenTo,
  passageOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

type GrimoireSection =
  | {
      readonly kind: "overview";
      readonly folio: Folio;
      readonly moveGrimoires: readonly MoveGrimoire[];
    }
  | {
      readonly kind: "members";
      readonly people: GrimoirePeople | undefined;
    }
  | {
      // The grimoire has no such passage.
      readonly kind: "missing";
    }
  | {
      readonly kind: "list";
      readonly passage: Passage;
      readonly contents: readonly Task[];
      readonly moveGrimoires: readonly MoveGrimoire[];
      // The grimoire's tallies, when the passage is a tally list.
      readonly tallies?: TallyGrimoire;
    }
  | {
      readonly kind: "essay";
      readonly passage: Passage;
      readonly essay: EssayContent;
    }
  | {
      readonly kind: "zotero";
      readonly passage: Passage;
      readonly zotero: ZoteroPassage | undefined;
    };

interface GrimoirePage {
  readonly grimoire: Grimoire;
  readonly section: GrimoireSection;
}

const TODAY: SQL<string> = dateInTimeZone(
  databaseInstant(),
  sql`${users.timeZone}`,
);

// The sections that show what counts today, such as check-offs, so that their
// read is kept only until the grimoire's next midnight.
const DATED: ReadonlySet<GrimoireSection["kind"]> = new Set([
  "overview",
  "list",
  "essay",
]);

const OVERVIEW_CONTENT = z.object({
  folio: z.object({
    today: z.string(),
    passages: z.unknown(),
    tasks: z.unknown(),
    nodes: z.unknown(),
    references: z.unknown(),
    tallies: z.unknown(),
  }),
  moves: z.unknown(),
});

const LIST_CONTENT = z.object({
  tasks: z.unknown(),
  moves: z.unknown(),
  today: z.string(),
  // Null unless the passage is a tally list.
  tallies: z.unknown(),
});

// The content of the view's section as one JSON column, which toSection
// parses. Postgres reads only the case of the passage's own kind.
function contentColumn(
  user: UserId,
  grimoire: GrimoireId,
  { section, citing }: GrimoireView,
): SQL<unknown> {
  if (section === "members") {
    return peopleColumn(user);
  }
  const moves = movesColumn(user, grimoire);
  if (section === "overview") {
    return jsonObject({ folio: jsonObject({ ...folioColumns(user) }), moves });
  }
  const list = jsonObject({
    tasks: tasksColumn(user),
    moves,
    today: sql`${TODAY}::text`,
    tallies: sql`case when ${passages.type} = 'tally' then ${tallyColumn(user, TODAY)} end`,
  });
  return sql<unknown>`case ${passages.type}
    when 'essay' then ${essayContentColumn(user, citing)}
    when 'zotero-collection' then ${zoteroColumn(user)}
    when 'task' then ${list}
    when 'tally' then ${list}
  end`;
}

function toSection(
  user: UserId,
  grimoire: Grimoire,
  { section }: GrimoireView,
  row: {
    readonly passage: typeof passages.$inferSelect | null;
    readonly content: unknown;
  },
): {
  readonly section: GrimoireSection;
  readonly open?: readonly GrimoireId[];
} {
  if (section === "members") {
    return {
      section: { kind: "members", people: toGrimoirePeople(row.content) },
    };
  }
  if (section === "overview") {
    const { folio, moves } = OVERVIEW_CONTENT.parse(row.content);
    const { choices, open } = toMoveChoices(user, moves, grimoire.id);
    return {
      section: {
        kind: "overview",
        folio: toFolio(grimoire, folio),
        moveGrimoires: choices,
      },
      open,
    };
  }
  if (row.passage === null) {
    return { section: { kind: "missing" } };
  }
  const passage = toPassage(row.passage);
  if (passage.type === "essay") {
    const essay = toEssayContent(row.content);
    return { section: { kind: "essay", passage, essay } };
  }
  if (passage.type === "zotero-collection") {
    const zotero = toZoteroPassage(passage, row.content);
    return { section: { kind: "zotero", passage, zotero } };
  }
  const { tasks, moves, today, tallies } = LIST_CONTENT.parse(row.content);
  const { choices, open } = toMoveChoices(user, moves, grimoire.id);
  return {
    section: {
      kind: "list",
      passage,
      contents: toTasks(tasks),
      moveGrimoires: choices,
      ...(passage.type === "tally" && {
        tallies: {
          quest: { id: grimoire.id, name: grimoire.name },
          today,
          tallies: toTallies(tallies),
        },
      }),
    },
    open,
  };
}

// The grimoire's page as view shows it, or undefined when the id is
// malformed, unknown or not open to the user.
async function readGrimoirePage(
  user: UserId,
  id: string,
  view: GrimoireView,
): Promise<GrimoirePage | undefined> {
  const grimoire = parseGrimoireId(id);
  if (grimoire === undefined) {
    return undefined;
  }
  return await readPage(user, grimoire, view);
}

async function readPage(
  user: UserId,
  id: GrimoireId,
  view: GrimoireView,
): Promise<GrimoirePage | undefined> {
  "use cache";
  return await withAppErrors(
    "readGrimoirePage",
    async (): Promise<GrimoirePage | undefined> => {
      let isPassageShown: SQL | undefined = sql`false`;
      if (view.section !== "overview" && view.section !== "members") {
        isPassageShown = and(
          eq(passages.id, view.section),
          eq(passages.questId, quests.id),
          passageOpenTo(user),
        );
      }
      const [row] = await getDb()
        .select({
          ...GRIMOIRE_COLUMNS,
          ...SHARING_COLUMNS,
          secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
          passage: passages,
          content: contentColumn(user, id, view),
        })
        .from(quests)
        .innerJoin(users, eq(users.id, quests.userId))
        .leftJoin(passages, isPassageShown)
        .where(and(eq(quests.id, id), grimoireOpenTo(user)));
      if (row === undefined) {
        keepRead(user, [id]);
        return undefined;
      }
      const [grimoire] = toGrimoires(user, [row]);
      if (grimoire === undefined) {
        return undefined;
      }
      const { section, open = [] } = toSection(user, grimoire, view, row);
      let secondsLeft: number | undefined;
      if (DATED.has(section.kind)) {
        ({ secondsLeft } = row);
      }
      keepRead(user, [id, ...open], { secondsLeft });
      return { grimoire, section };
    },
  );
}

export type { GrimoirePage, GrimoireSection };
export { readGrimoirePage };
