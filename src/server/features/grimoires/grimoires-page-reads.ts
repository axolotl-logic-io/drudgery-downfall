import type {
  GrimoiresBrowsing,
  GrimoiresProps,
} from "@/components/features/grimoires/grimoire-folios.ts";
import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";
import { DAYS_PER_WEEK, MS_PER_DAY } from "@/constants/shared/time.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { GrimoireEntry } from "@/domain/features/grimoires/grimoire-entry.ts";
import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import type { PendingGrimoire } from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { isResting } from "@/rules/features/grimoires/resting.ts";
import { readGrimoireIndex } from "@/server/features/grimoires/grimoire-index-reads.ts";
import { searchGrimoires } from "@/server/features/grimoires/grimoire-search-reads.ts";
import { systemNow } from "@/util/shared/clock.ts";
import { localDate } from "@/util/shared/local-date.ts";

const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

// How many dates ago a moment was, in the reader's time zone: 0 on the same
// date, and 1 for 23:00 as soon as midnight has passed.
function datesAgo(moment: Date, now: Date, timeZone: string): number {
  const apart =
    Date.parse(localDate(now, timeZone)) -
    Date.parse(localDate(moment, timeZone));
  return Math.max(0, apart / MS_PER_DAY);
}

function grimoireListEntry(
  entry: GrimoireEntry,
  now: Date,
  timeZone: string,
): GrimoireListEntry {
  const { grimoire, lastActive } = entry;
  const days = datesAgo(lastActive, now, timeZone);
  let activity = RELATIVE.format(-days, "day");
  if (days === 0) {
    activity = GRIMOIRES_PAGE_COPY.today;
  } else if (days === DAYS_PER_WEEK) {
    activity = GRIMOIRES_PAGE_COPY.lastWeek;
  }
  return {
    ...entry,
    activity,
    resting: isResting({ status: grimoire.status, lastActive }, now),
  };
}

// The page without a search: the pinned grimoires and every grimoire. The
// kept read holds when each was last active, and every request compares that
// with the time now.
async function readGrimoiresBrowse(user: UserId): Promise<{
  readonly browsing: GrimoiresBrowsing;
  readonly pending: readonly PendingGrimoire[];
}> {
  const { entries, pinned, pending, timeZone } = await readGrimoireIndex(user);
  const now = systemNow();
  return {
    browsing: {
      entries: entries.map((entry) => grimoireListEntry(entry, now, timeZone)),
      pins: pinned.map(({ pin }) => pin),
      folios: pinned.map(({ pin, folio: { passages, pins, tallies } }) => ({
        id: pin.id,
        passages,
        defaultPassages: pins.map(({ id }) => id),
        tallies,
      })),
    },
    pending,
  };
}

// The page has the invitations above what it browses or found, from one
// statement either way.
async function readGrimoiresPage(
  user: UserId,
  query: string,
): Promise<
  Omit<GrimoiresProps, "query"> & {
    readonly pending: readonly PendingGrimoire[];
  }
> {
  if (query === "") {
    return { ...(await readGrimoiresBrowse(user)), found: undefined };
  }
  // Each text searched for is a cached read of its own, and no name or task is
  // this long. Postgres counts a character that takes two UTF-16 units as one.
  if (query.length > 2 * TASK_LINE_MAX) {
    const { pending } = await readGrimoireIndex(user);
    const found = { grimoires: [], passages: [] };
    return { pending, browsing: undefined, found };
  }
  const { pending, ...found } = await searchGrimoires(user, query);
  return { pending, browsing: undefined, found };
}

export { readGrimoiresPage };
