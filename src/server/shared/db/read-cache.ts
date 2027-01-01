// Every cached read takes the acting user first, because Next keys the result
// by its arguments.

import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { isNextServer } from "@/server/shared/env.ts";

const READ_STALE_SECONDS = 300;
const READ_REVALIDATE_SECONDS = 3600;
// Next's limit for one cache entry.
const MAX_TAGS = 128;
const WIDE_READ_TAG = "wide-goal-reads";

function accountTag(user: UserId): string {
  return `account:${user}`;
}

function goalTag(goal: GoalId): string {
  return `goal:${goal}`;
}

type OwnRead = "timer" | "home-pins" | "goal-pins" | "snoozes" | "user";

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

function keepRead(
  user: UserId,
  goals: readonly GoalId[],
  { secondsLeft, ownReads = [] }: KeptRead = {},
): void {
  if (!isNextServer()) {
    return;
  }
  const own = ownReads.map((read) => ownReadTag(user, read));
  const tags = new Set([accountTag(user), ...own, ...goals.map(goalTag)]);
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
  readonly goals?: readonly GoalId[];
  /** Accounts whose own details changed, such as their name. */
  readonly users?: readonly UserId[];
}

// Next allows updateTag only in Server Actions, and route handlers call this
// too.
function expireReads({ accounts = [], goals = [], users = [] }: Changed): void {
  if (!isNextServer()) {
    return;
  }
  const tags = new Set([...accounts.map(accountTag), ...goals.map(goalTag)]);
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
export { expireAfterWrite, expireOwnRead, expireReads, keepOwnRead, keepRead, tagUserRead };
