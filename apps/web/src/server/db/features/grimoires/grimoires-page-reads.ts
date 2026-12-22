import type {
  GrimoireFolio,
  GrimoireSearchMatch,
  GrimoiresProps,
} from "@/components/features/grimoires/grimoire-folios.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/grimoires-page.ts";
import type { GrimoireEntry } from "@/domain/grimoires/grimoire-entry.ts";
import type { GrimoireListEntry } from "@/domain/grimoires/grimoire-list.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { MoveGrimoire } from "@/domain/passages/move-choices.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import {
  readGrimoireEntries,
  readGrimoiresTime,
} from "@/server/db/features/grimoires/grimoire-index-store.ts";
import { readGrimoirePins } from "@/server/db/features/grimoires/grimoire-pin-reads.ts";
import {
  type GrimoireSearch,
  searchGrimoires,
} from "@/server/db/features/grimoires/grimoire-search-store.ts";
import { listPendingGrimoires } from "@/server/db/features/grimoires/membership-reads.ts";
import { readMoveGrimoires } from "@/server/db/features/passages/passage-move-reads.ts";
import { readPassagePins } from "@/server/db/features/passages/passage-pin-reads.ts";
import { readGrimoirePassage } from "@/server/db/features/passages/passage-reads.ts";
import { readGrimoireTallies } from "@/server/db/features/tallies/tally-reads.ts";
import { NO_MOVE_GRIMOIRES } from "@/shared/constants/grimoires.ts";
import {
  readPassageSummaries,
  readPassageSummary,
} from "./passage-summary-reads.ts";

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

// Read only when the page needs it; otherwise there is nothing to read.
function readWhen<T>(
  isNeeded: boolean,
  read: () => Promise<T>,
): Promise<T> | undefined {
  if (!isNeeded) {
    return undefined;
  }
  return read();
}

async function readFolio(user: UserId, id: GrimoireId): Promise<GrimoireFolio> {
  const [{ passages, tallies }, pins] = await Promise.all([
    readPassageSummaries(user, id),
    readPassagePins(user, id),
  ]);
  return {
    id,
    passages,
    defaultPassages: pins.map((pin) => pin.id),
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
        const [list, tallies, moveGrimoires] = await Promise.all([
          ids.length > 0 && readGrimoirePassage(user, quest.id, listId),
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
