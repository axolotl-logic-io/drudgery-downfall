import {
  readGrimoireEntries,
  readGrimoiresTime,
} from "@/server/reads/grimoires/grimoire-index-store.ts";
import { readGrimoirePins } from "@/server/reads/grimoires/grimoire-pin-reads.ts";
import {
  type GrimoireSearch,
  searchGrimoires,
} from "@/server/reads/grimoires/grimoire-search-store.ts";
import { listPendingGrimoires } from "@/server/reads/grimoires/membership-reads.ts";
import { readGrimoireToday } from "@/server/reads/passages/date-store.ts";
import { readMoveGrimoires } from "@/server/reads/passages/passage-move-choices.ts";
import { readPassagePins } from "@/server/reads/passages/passage-pin-reads.ts";
import { readGrimoirePassage } from "@/server/reads/passages/passage-reads.ts";
import { readGrimoireTallies } from "@/server/reads/tallies/tally-reads.ts";
import type { GrimoireEntry } from "@/shared/contracts/grimoires/grimoire-entry.ts";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import {
  type GrimoireListEntry,
  NO_MOVE_GRIMOIRES,
} from "@/shared/domain/grimoires/grimoire-list.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
import type {
  GrimoireFolio,
  GrimoireSearchMatch,
  GrimoiresProps,
} from "@/shared/presentation/grimoires/grimoire-folios.ts";
import { readPassageSummaries, readPassageSummary } from "./passage-summary.ts";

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

// Read only when the condition holds; otherwise there is nothing to read.
function readWhen<T>(
  condition: boolean,
  read: () => Promise<T>,
): Promise<T> | undefined {
  if (!condition) {
    return undefined;
  }
  return read();
}

async function readFolio(user: UserId, id: GrimoireId): Promise<GrimoireFolio> {
  const [{ passages, tallies }, pins, today] = await Promise.all([
    readPassageSummaries(user, id),
    readPassagePins(user, id),
    readGrimoireToday(user, id),
  ]);
  return {
    id,
    passages,
    defaultPassages: pins.map((pin) => pin.id),
    today,
    tallies,
  };
}

function readMatches(
  user: UserId,
  { passages, tasks }: GrimoireSearch,
): Promise<GrimoireSearchMatch[]> {
  const groups = new Map<
    PassageId,
    {
      readonly quest: GrimoireSearchMatch["quest"];
      readonly passage: GrimoireSearchMatch["passage"];
      readonly ids: GrimoireSearchMatch["matches"][number][];
      readonly type: GrimoireSearch["tasks"][number]["type"] | undefined;
    }
  >();
  for (const passage of passages) {
    groups.set(passage.id, {
      quest: passage.quest,
      passage,
      ids: [],
      type: undefined,
    });
  }
  for (const task of tasks) {
    const previous = groups.get(task.list.id);
    if (previous === undefined) {
      groups.set(task.list.id, {
        quest: task.quest,
        passage: undefined,
        ids: [task.id],
        type: task.type,
      });
    } else {
      previous.ids.push(task.id);
      groups.set(task.list.id, { ...previous, type: task.type });
    }
  }
  const destinations = new Map<GrimoireId, Promise<MoveGrimoire[]>>();
  return Promise.all(
    Array.from(
      groups,
      async ([
        listId,
        { quest, passage, ids, type },
      ]): Promise<GrimoireSearchMatch> => {
        let choices = destinations.get(quest.id);
        if (ids.length > 0 && choices === undefined) {
          choices = readMoveGrimoires(user, quest.id);
          destinations.set(quest.id, choices);
        }
        const [list, today, tallies, moveGrimoires] = await Promise.all([
          ids.length > 0 && readGrimoirePassage(user, quest.id, listId),
          readWhen(type === "date", () => readGrimoireToday(user, quest.id)),
          readWhen(type === "tally", () => readGrimoireTallies(user, quest.id)),
          choices,
        ]);
        let folio: GrimoireSearchMatch["folio"];
        if (list) {
          folio = await readPassageSummary(user, quest.id, list);
        }
        return {
          quest,
          listId,
          passage,
          folio,
          matches: ids,
          today,
          tallies,
          moveGrimoires: moveGrimoires ?? NO_MOVE_GRIMOIRES,
        };
      },
    ),
  );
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
