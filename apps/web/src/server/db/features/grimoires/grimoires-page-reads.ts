import type {
  GrimoireFolio,
  GrimoireSearchMatch,
  GrimoiresProps,
} from "@/components/features/grimoires/grimoire-folios.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/grimoires-page.ts";
import type { GrimoireEntry } from "@/domain/grimoires/grimoire-entry.ts";
import type { GrimoireListEntry } from "@/domain/grimoires/grimoire-list.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import {
  readGrimoireEntries,
  readGrimoiresTime,
} from "@/server/db/features/grimoires/grimoire-index-reads.ts";
import { readGrimoirePins } from "@/server/db/features/grimoires/grimoire-pin-reads.ts";
import {
  type GrimoireSearch,
  searchGrimoires,
} from "@/server/db/features/grimoires/grimoire-search-reads.ts";
import { listPendingGrimoires } from "@/server/db/features/grimoires/membership-reads.ts";
import { readMoveGrimoires } from "@/server/db/features/passages/passage-move-reads.ts";
import { readGrimoireTasks } from "@/server/db/features/passages/task-reads.ts";
import { readGrimoireTallies } from "@/server/db/features/tallies/tally-reads.ts";
import { NO_MOVE_GRIMOIRES } from "@/shared/constants/grimoires.ts";
import { grimoirePath } from "@/shared/paths/grimoire-path.ts";
import { readWhen } from "@/shared/read-when.ts";
import { readPassageSummaries } from "./passage-summary-reads.ts";

const DAY_MS = 86_400_000;
const RESTING_DAYS = 30;
const DAYS_IN_WEEK = 7;
const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function grimoireListEntry(entry: GrimoireEntry, now: Date): GrimoireListEntry {
  const days = Math.max(
    0,
    Math.floor((now.getTime() - entry.lastActive.getTime()) / DAY_MS),
  );
  let activity = RELATIVE.format(-days, "day");
  if (days === 0) {
    activity = GRIMOIRES_PAGE_COPY.today;
  } else if (days === DAYS_IN_WEEK) {
    activity = GRIMOIRES_PAGE_COPY.lastWeek;
  }
  return {
    ...entry,
    activity,
    resting: entry.quest.status === "active" && days >= RESTING_DAYS,
  };
}

async function readFolio(user: UserId, id: GrimoireId): Promise<GrimoireFolio> {
  const { passages, pins, tallies } = await readPassageSummaries(user, id);
  return {
    id,
    passages,
    defaultPassages: pins.map((pin) => pin.id),
    tallies,
  };
}

// What the passages of a quest with matching tasks are shown with. The
// quests that a task can move to include the quest and its passages.
async function readMatchContents(
  user: UserId,
  id: GrimoireId,
  tasks: GrimoireSearch["tasks"],
): Promise<{
  readonly contents: Awaited<ReturnType<typeof readGrimoireTasks>>;
  readonly tallies: GrimoireSearchMatch["tallies"];
  readonly moveGrimoires: GrimoireSearchMatch["moveGrimoires"];
}> {
  const [contents, tallies, moveGrimoires] = await Promise.all([
    readGrimoireTasks(user, id),
    readWhen(
      tasks.some(({ type }) => type === "tally"),
      () => readGrimoireTallies(user, id),
    ),
    readMoveGrimoires(user, id),
  ]);
  return { contents, tallies, moveGrimoires };
}

// The passages whose names match, then the others with a matching task.
async function readMatches(
  user: UserId,
  { passages, tasks }: GrimoireSearch,
): Promise<GrimoireSearchMatch[]> {
  const contentsByGrimoire = new Map(
    await Promise.all(
      Array.from(
        Map.groupBy(tasks, ({ quest }) => quest.id),
        async ([id, found]) =>
          [id, await readMatchContents(user, id, found)] as const,
      ),
    ),
  );
  const named = new Map(passages.map((passage) => [passage.id, passage]));
  const tasksByPassage = Map.groupBy(tasks, ({ listId }) => listId);
  const grimoires = new Map([
    ...passages.map(({ id, quest }) => [id, quest] as const),
    ...tasks.map(({ listId, quest }) => [listId, quest] as const),
  ]);
  return Array.from(grimoires, ([listId, quest]): GrimoireSearchMatch => {
    const found = tasksByPassage.get(listId) ?? [];
    const match = {
      quest,
      listId,
      passage: named.get(listId),
      matches: found.map(({ id }) => id),
    };
    const read = contentsByGrimoire.get(quest.id);
    const list = read?.moveGrimoires
      .find(({ id }) => id === quest.id)
      ?.passages.find(({ id }) => id === listId);
    if (found.length === 0 || read === undefined || list === undefined) {
      return {
        ...match,
        folio: undefined,
        tallies: undefined,
        moveGrimoires: NO_MOVE_GRIMOIRES,
      };
    }
    let tallies: GrimoireSearchMatch["tallies"];
    if (list.type === "tally") {
      ({ tallies } = read);
    }
    return {
      ...match,
      folio: {
        list,
        href: grimoirePath(quest.id, listId),
        contents: read.contents.get(listId) ?? [],
      },
      tallies,
      moveGrimoires: read.moveGrimoires,
    };
  });
}

async function readGrimoiresPage(
  user: UserId,
  query: string,
): Promise<
  Omit<GrimoiresProps, "query"> & {
    readonly pending: Awaited<ReturnType<typeof listPendingGrimoires>>;
  }
> {
  const [entries, pending, pins, found, now] = await Promise.all([
    readGrimoireEntries(user),
    listPendingGrimoires(user),
    readGrimoirePins(user),
    searchGrimoires(user, query),
    readGrimoiresTime(user),
  ]);
  const [folios, matches] = await Promise.all([
    Promise.all(pins.map(({ id }) => readFolio(user, id))),
    readMatches(user, found),
  ]);
  return {
    pending,
    entries: entries.map((entry) => grimoireListEntry(entry, now)),
    needsLife: !entries.some(
      ({ quest }) => quest.life && quest.sharing.kind !== "joined",
    ),
    pins,
    folios,
    matches,
  };
}

export { readGrimoiresPage };
