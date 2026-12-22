import type {
  GrimoireFolio,
  GrimoiresBrowsing,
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
import { searchGrimoires } from "@/server/db/features/grimoires/grimoire-search-reads.ts";
import { listPendingGrimoires } from "@/server/db/features/grimoires/membership-reads.ts";
import { readWhen } from "@/shared/read-when.ts";
import { daysQuiet, isResting } from "@/shared/rules/grimoires/resting.ts";
import { readPassageSummaries } from "./passage-summary-reads.ts";

const DAYS_IN_WEEK = 7;
const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function grimoireListEntry(entry: GrimoireEntry, now: Date): GrimoireListEntry {
  const { quest, lastActive } = entry;
  const days = daysQuiet(lastActive, now);
  let activity = RELATIVE.format(-days, "day");
  if (days === 0) {
    activity = GRIMOIRES_PAGE_COPY.today;
  } else if (days === DAYS_IN_WEEK) {
    activity = GRIMOIRES_PAGE_COPY.lastWeek;
  }
  return {
    ...entry,
    activity,
    resting: isResting({ status: quest.status, lastActive }, now),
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

// The page without a search: the pinned grimoires and every grimoire.
async function readGrimoiresBrowse(user: UserId): Promise<GrimoiresBrowsing> {
  const [entries, pins, now] = await Promise.all([
    readGrimoireEntries(user),
    readGrimoirePins(user),
    readGrimoiresTime(user),
  ]);
  return {
    entries: entries.map((entry) => grimoireListEntry(entry, now)),
    needsLife: !entries.some(
      ({ quest }) => quest.life && quest.sharing.kind !== "joined",
    ),
    pins,
    folios: await Promise.all(pins.map(({ id }) => readFolio(user, id))),
  };
}

// A search reads only what its results show, in one statement. The
// invitations above them are a kept read of their own.
async function readGrimoiresPage(
  user: UserId,
  query: string,
): Promise<
  Omit<GrimoiresProps, "query"> & {
    readonly pending: Awaited<ReturnType<typeof listPendingGrimoires>>;
  }
> {
  const [pending, browsing, found] = await Promise.all([
    listPendingGrimoires(user),
    readWhen(query === "", () => readGrimoiresBrowse(user)),
    readWhen(query !== "", () => searchGrimoires(user, query)),
  ]);
  return { pending, browsing, found };
}

export { readGrimoiresPage };
