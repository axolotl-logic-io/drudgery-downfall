// Cached reads keep their results in Next's cache ("use cache"), keyed by their
// arguments, the acting user first, and tagged by what they read. A write
// expires the tags of everything it changed, for every user who reads it, in
// the same request: a Server Action's own page re-renders with the change and
// every other reader gets it on their next render.
//
// Tags identify what a read depends on:
//   the account tag  everything of one user's own, and which grimoires and
//                    invitations are open to them. Every cached read has
//                    its reader's, except the signed-in user's own row.
//   an own-read tag  one of the user's reads that a single write changes
//                    and no other read depends on: their timer, their Home
//                    pins, their pinned grimoires, their snoozes or their
//                    own row, "user". That write expires this tag, and
//                    leaves the user's other reads kept. The read has the account tag too, so
//                    expiring the account expires it. Only "user" has no
//                    other tag, so expiring the account doesn't expire it,
//                    and a write to the user's name or time zone expires
//                    both.
//   a grimoire's tag
//                    everything reached through one grimoire, for everyone
//                    it is open to.
//   the wide tag     reads across too many grimoires to tag individually.
// Reads and writes build them through grimoire-read-cache.ts and the
// functions here; nothing else names a tag.
//
// A write that saves nothing expires its user's account tag, because their page
// can be out of date: expireAfterWrite does so. A write from a form or field
// that must stay open, such as a rename, expires only what it saves, and says
// so where it does.
//
// The browser's router can keep a prefetched page for READ_STALE_SECONDS. A
// Server Action that expires a tag clears the acting browser's router cache at
// once. Another member's browser can show a page it prefetched before the
// change for up to that long, and every render after it reads the change.

import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { isNextServer } from "@/server/shared/env.ts";

const READ_STALE_SECONDS = 300;
// Reads change only through the app's writes, which expire them, so a kept
// read is recomputed in the background after this long only to pick up a
// change made outside the app, such as a migration.
const READ_REVALIDATE_SECONDS = 3600;
// Next keeps up to this many tags on one cache entry.
const MAX_TAGS = 128;
const WIDE_READ_TAG = "wide-grimoire-reads";

function accountTag(user: UserId): string {
  return `account:${user}`;
}

function grimoireTag(grimoire: GrimoireId): string {
  return `grimoire:${grimoire}`;
}

// The user's reads that have a tag of their own.
type OwnRead = "timer" | "home-pins" | "grimoire-pins" | "snoozes" | "user";

function ownReadTag(user: UserId, read: OwnRead): string {
  return `${read}:${user}`;
}

function keepUntilChanged(): void {
  cacheLife({
    stale: READ_STALE_SECONDS,
    revalidate: READ_REVALIDATE_SECONDS,
  });
}

interface KeptRead {
  // How long the read stays right, when it depends on the date, such as
  // which tasks are checked off today.
  readonly secondsLeft?: number | undefined;
  // The user's own reads that it includes, so their writes expire it.
  readonly ownReads?: readonly OwnRead[];
}

// Tags the read in progress with its reader's account, the grimoires it reads
// through and whatever else it depends on, and keeps it until secondsLeft.
// Called from inside a "use cache" function. Outside the Next server, as in a
// Playwright test seeding data, nothing is kept.
function keepRead(
  user: UserId,
  grimoires: readonly GrimoireId[],
  { secondsLeft, ownReads = [] }: KeptRead = {},
): void {
  if (!isNextServer()) {
    return;
  }
  const own = ownReads.map((read) => ownReadTag(user, read));
  const tags = new Set([
    accountTag(user),
    ...own,
    ...grimoires.map(grimoireTag),
  ]);
  if (tags.size > MAX_TAGS) {
    cacheTag(accountTag(user), ...own, WIDE_READ_TAG);
  } else {
    cacheTag(...tags);
  }
  if (secondsLeft === undefined) {
    keepUntilChanged();
    return;
  }
  cacheLife({
    stale: Math.min(READ_STALE_SECONDS, secondsLeft),
    revalidate: secondsLeft,
    expire: secondsLeft,
  });
}

// Keeps the read in progress, one of user's own reads, until its own write
// changes it or their account's reads expire. Called as keepRead is.
function keepOwnRead(user: UserId, read: OwnRead): void {
  if (!isNextServer()) {
    return;
  }
  cacheTag(accountTag(user), ownReadTag(user, read));
  keepUntilChanged();
}

// Lets a write to the signed-in user's own row expire the read in progress,
// and nothing else: every other write leaves the user as they were.
function tagUserRead(user: UserId): void {
  if (isNextServer()) {
    cacheTag(ownReadTag(user, "user"));
  }
}

// What a write changed: the accounts and grimoires whose reads it expires.
interface Changed {
  readonly accounts?: readonly UserId[];
  readonly grimoires?: readonly GrimoireId[];
}

// Expires every kept read of the changed accounts and grimoires. Inside a
// Server Action this is updateTag's immediate expiry, so the action's own
// re-render reads the change; it also works in route handlers, where updateTag
// is not allowed. Outside the Next server, as in a script or a Playwright test
// seeding data, there is no Next cache to expire.
function expireReads({ accounts = [], grimoires = [] }: Changed): void {
  if (!isNextServer()) {
    return;
  }
  const tags = new Set([
    ...accounts.map(accountTag),
    ...grimoires.map(grimoireTag),
  ]);
  if (tags.size > 0) {
    tags.add(WIDE_READ_TAG);
  }
  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }
}

// Expires one of user's own reads and nothing else, as expireReads does.
function expireOwnRead(user: UserId, read: OwnRead): void {
  if (!isNextServer()) {
    return;
  }
  revalidateTag(ownReadTag(user, read), { expire: 0 });
}

// Expires what user's write changed if it saved, one of their own reads or the
// reads of accounts and grimoires. Otherwise expires their account's reads, to
// show what is there now.
function expireAfterWrite(
  user: UserId,
  isSaved: boolean,
  changed: OwnRead | Changed,
): void {
  if (!isSaved) {
    expireReads({ accounts: [user] });
  } else if (typeof changed === "string") {
    expireOwnRead(user, changed);
  } else {
    expireReads(changed);
  }
}

export type { Changed, OwnRead };
export {
  expireAfterWrite,
  expireOwnRead,
  expireReads,
  keepOwnRead,
  keepRead,
  tagUserRead,
};
