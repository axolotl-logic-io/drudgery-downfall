// Every cached read takes the acting user first, because Next keys the result
// by its arguments. A read that is the same for every reader takes the people
// that it reads instead.

import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { isNextServer } from "@/server/shared/env.ts";

const READ_STALE_SECONDS = 300;
const READ_REVALIDATE_SECONDS = 3600;
// Next's limit for one cache entry.
const MAX_TAGS = 128;
const WIDE_READ_TAG = "wide-grimoire-reads";

function accountTag(user: UserId): string {
  return `account:${user}`;
}

function grimoireTag(grimoire: GrimoireId): string {
  return `grimoire:${grimoire}`;
}

type OwnRead = "timer" | "home-pins" | "skirmish-pins" | "grimoire-pins" | "snoozes" | "user";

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
  readonly secondsLeft?: number | undefined;
  readonly ownReads?: readonly OwnRead[];
}

function keepTagged(
  own: readonly string[],
  grimoires: readonly GrimoireId[],
  secondsLeft: number | undefined,
): void {
  const tags = new Set([...own, ...grimoires.map(grimoireTag)]);
  if (tags.size > MAX_TAGS) {
    // Every change to an account or a grimoire expires the wide reads too.
    cacheTag(...own.slice(0, MAX_TAGS - 1), WIDE_READ_TAG);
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

function keepRead(
  user: UserId,
  grimoires: readonly GrimoireId[],
  { secondsLeft, ownReads = [] }: KeptRead = {},
): void {
  if (isNextServer()) {
    const own = [accountTag(user), ...ownReads.map((read) => ownReadTag(user, read))];
    keepTagged(own, grimoires, secondsLeft);
  }
}

function keepSharedRead(
  people: readonly UserId[],
  grimoires: readonly GrimoireId[],
  secondsLeft: number,
): void {
  if (isNextServer()) {
    keepTagged(people.map(accountTag), grimoires, secondsLeft);
  }
}

function keepOwnRead(user: UserId, read: OwnRead): void {
  if (!isNextServer()) {
    return;
  }
  cacheTag(accountTag(user), ownReadTag(user, read));
  keepUntilChanged();
}

function tagUserRead(user: UserId): void {
  if (isNextServer()) {
    cacheTag(ownReadTag(user, "user"));
  }
}

interface Changed {
  readonly accounts?: readonly UserId[];
  readonly grimoires?: readonly GrimoireId[];
  /** Accounts whose own details changed, such as their name. */
  readonly users?: readonly UserId[];
}

// Next allows updateTag only in Server Actions, and route handlers call this
// too.
function expireReads({ accounts = [], grimoires = [], users = [] }: Changed): void {
  if (!isNextServer()) {
    return;
  }
  const tags = new Set([...accounts.map(accountTag), ...grimoires.map(grimoireTag)]);
  if (tags.size > 0) {
    tags.add(WIDE_READ_TAG);
  }
  for (const user of users) {
    tags.add(ownReadTag(user, "user"));
  }
  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }
}

function expireOwnRead(user: UserId, read: OwnRead): void {
  if (!isNextServer()) {
    return;
  }
  revalidateTag(ownReadTag(user, read), { expire: 0 });
}

function expireAfterWrite(
  user: UserId,
  { kind }: { readonly kind: string },
  changed: OwnRead | Changed,
): void {
  if (kind !== "saved") {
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
  keepSharedRead,
  tagUserRead,
};
