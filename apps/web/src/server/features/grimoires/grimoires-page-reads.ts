import type {
  GrimoiresBrowsing,
  GrimoiresProps,
} from "@/components/features/grimoires/grimoire-folios.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { GrimoireEntry } from "@/domain/features/grimoires/grimoire-entry.ts";
import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import type { PendingGrimoire } from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readGrimoireIndex } from "@/server/features/grimoires/grimoire-index-reads.ts";
import { searchGrimoires } from "@/server/features/grimoires/grimoire-search-reads.ts";
import { daysQuiet, isResting } from "@/server/features/grimoires/resting.ts";
import { systemNow } from "@/util/shared/clock.ts";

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

// The page without a search: the pinned grimoires and every grimoire. The
// kept read holds when each was last active, and every request compares that
// with the time now.
async function readGrimoiresBrowse(user: UserId): Promise<{
  readonly browsing: GrimoiresBrowsing;
  readonly pending: readonly PendingGrimoire[];
}> {
  const { entries, pinned, pending } = await readGrimoireIndex(user);
  const now = systemNow();
  return {
    browsing: {
      entries: entries.map((entry) => grimoireListEntry(entry, now)),
      needsLife: !entries.some(
        ({ quest }) => quest.life && quest.sharing.kind !== "joined",
      ),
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
  const { pending, ...found } = await searchGrimoires(user, query);
  return { pending, browsing: undefined, found };
}

export { readGrimoiresPage };
