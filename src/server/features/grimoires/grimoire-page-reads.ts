// What a grimoire's page and its header show, read in one statement: the
// grimoire, the passage that is open, and the content of the section. Each
// kind of content has its column in its own feature's file.

import { and, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireView } from "@/domain/features/grimoires/grimoire-view.ts";
import type { GrimoirePeople } from "@/domain/features/grimoires/membership.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import {
  CONTENT_OF,
  LIST_PASSAGE_KIND,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  type UserId,
} from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import {
  type EssayContent,
  essayContentColumn,
  toEssayContent,
} from "@/server/features/essays/essay-content-reads.ts";
import { folioColumn } from "@/server/features/grimoires/folio-columns.ts";
import {
  type Folio,
  toFolio,
} from "@/server/features/grimoires/folio-reads.ts";
import {
  GRIMOIRE_FIELDS,
  toGrimoire,
} from "@/server/features/grimoires/grimoire-reads.ts";
import { SHARING_COLUMNS } from "@/server/features/grimoires/grimoire-sharing.ts";
import {
  peopleColumn,
  toGrimoirePeople,
} from "@/server/features/grimoires/membership-reads.ts";
import {
  movesColumn,
  toMoveChoices,
} from "@/server/features/passages/passage-move-reads.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { tasksColumn } from "@/server/features/passages/task-reads.ts";
import { tallyColumn } from "@/server/features/tallies/tally-reads.ts";
import {
  toZoteroPassage,
  zoteroColumn,
} from "@/server/features/zotero/zotero-passage-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { secondsToMidnight } from "@/server/shared/db/grimoire-read-cache.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import {
  grimoireOpenTo,
  passageOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { readObject, readWhen } from "@/server/shared/db/read-rows.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

type GrimoireSection =
  | {
      readonly kind: "overview";
      readonly folio: Folio;
      readonly moveGrimoires: readonly MoveGrimoire[];
    }
  | {
      readonly kind: "members";
      readonly people: GrimoirePeople;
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
      // The grimoire's tallies, when the passage is a tally passage.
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
      readonly zotero: ZoteroPassage;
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

// What a column function's SQL reads.
type ValueOf<F extends (...parameters: never) => SQL> =
  ReturnType<F>["_"]["type"];

// The content of the view's section. Each field is null for a view, or for a
// passage of a kind, that doesn't show it.
interface Content {
  readonly people: ValueOf<typeof peopleColumn> | null;
  readonly overview: {
    readonly folio: ValueOf<typeof folioColumn>;
    readonly moves: ValueOf<typeof movesColumn>;
  } | null;
  readonly list: {
    readonly tasks: ValueOf<typeof tasksColumn>;
    readonly moves: ValueOf<typeof movesColumn>;
    readonly today: LocalDate;
    // Null unless the passage is a tally passage.
    readonly tallies: ValueOf<typeof tallyColumn> | null;
  } | null;
  readonly essay: ValueOf<typeof essayContentColumn> | null;
  readonly zotero: ValueOf<typeof zoteroColumn> | null;
}

type ContentColumns = {
  readonly [Name in keyof Content]: SQL<Content[Name]>;
};

const NONE: SQL<null> = sql<null>`null`;
const NO_CONTENT: ContentColumns = {
  people: NONE,
  overview: NONE,
  list: NONE,
  essay: NONE,
  zotero: NONE,
};

// Postgres reads only the content of the passage's own kind.
function contentColumns(
  user: UserId,
  grimoire: GrimoireId,
  { section, citing }: GrimoireView,
): ContentColumns {
  if (section === "members") {
    return { ...NO_CONTENT, people: peopleColumn(user) };
  }
  const moves = movesColumn(user, grimoire);
  if (section === "overview") {
    const overview = readObject({ folio: folioColumn(user), moves });
    return { ...NO_CONTENT, overview };
  }
  const { type } = passages;
  const list = readObject({
    tasks: tasksColumn(user),
    moves,
    today: sql<string>`${TODAY}::text`,
    tallies: readWhen(eq(type, "tally"), tallyColumn(user, TODAY)),
  });
  return {
    ...NO_CONTENT,
    list: readWhen(inArray(type, LIST_PASSAGE_KIND.options), list),
    essay: readWhen(eq(type, "essay"), essayContentColumn(user, citing)),
    zotero: readWhen(eq(type, "zotero-collection"), zoteroColumn(user)),
  };
}

// The content that the read has for the passage's own kind.
function contentRead<T>(content: T | null): T {
  if (content === null) {
    throw new Error("The passage's read came back empty");
  }
  return content;
}

function toSection(
  user: UserId,
  grimoire: Grimoire,
  row: Content & { readonly passage: Passage | null },
): {
  readonly section: GrimoireSection;
  readonly open?: readonly GrimoireId[];
} {
  const { people, overview, passage, list, essay, zotero } = row;
  if (people !== null) {
    return { section: { kind: "members", people: toGrimoirePeople(people) } };
  }
  if (overview !== null) {
    const { choices, open } = toMoveChoices(user, overview.moves);
    return {
      section: {
        kind: "overview",
        folio: toFolio(grimoire.id, overview.folio),
        moveGrimoires: choices,
      },
      open,
    };
  }
  if (passage === null) {
    return { section: { kind: "missing" } };
  }
  const kind = CONTENT_OF[passage.type];
  switch (kind) {
    case "essay":
      return {
        section: { kind, passage, essay: toEssayContent(contentRead(essay)) },
      };
    case "zotero":
      return {
        section: { kind, passage, zotero: toZoteroPassage(passage, zotero) },
      };
    case "list": {
      const { tasks, moves, today, tallies } = contentRead(list);
      const { choices, open } = toMoveChoices(user, moves);
      return {
        section: {
          kind,
          passage,
          contents: tasks,
          moveGrimoires: choices,
          ...(tallies !== null && {
            tallies: {
              today,
              tallies,
            },
          }),
        },
        open,
      };
    }
    default:
      return kind satisfies never;
  }
}

// The grimoire's page as view shows it, or undefined when the id is
// malformed, unknown or not open to the user.
async function readGrimoirePage(
  user: UserId,
  id: string,
  view: GrimoireView,
): Promise<GrimoirePage | undefined> {
  const grimoire = GRIMOIRE_ID.safeParse(id).data;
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
      const isPassageShown: SQL | undefined =
        view.section !== "overview" && view.section !== "members"
          ? and(
              eq(passages.id, view.section),
              eq(passages.grimoireId, grimoires.id),
              passageOpenTo(user),
            )
          : sql`false`;
      const [row] = await getDb()
        .select({
          ...GRIMOIRE_FIELDS,
          ...SHARING_COLUMNS,
          secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
          passage: PASSAGE_FIELDS,
          ...contentColumns(user, id, view),
        })
        .from(grimoires)
        .innerJoin(users, eq(users.id, grimoires.userId))
        .leftJoin(passages, isPassageShown)
        .where(and(eq(grimoires.id, id), grimoireOpenTo(user)));
      if (row === undefined) {
        keepRead(user, [id]);
        return undefined;
      }
      const grimoire = toGrimoire(user, row);
      const { section, open = [] } = toSection(user, grimoire, row);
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
