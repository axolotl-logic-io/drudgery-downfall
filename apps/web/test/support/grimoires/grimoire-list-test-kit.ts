// The parts of what the Grimoires page reads, for the server and acceptance
// tests that check which grimoires someone has, has pinned or is invited to.

import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireEntry } from "@/domain/features/grimoires/grimoire-entry.ts";
import type { GrimoirePin } from "@/domain/features/grimoires/grimoire-pin.ts";
import type { PendingGrimoire } from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readGrimoireIndex } from "@/server/features/grimoires/grimoire-index-reads.ts";

async function readGrimoireEntries(
  user: UserId,
): Promise<readonly GrimoireEntry[]> {
  return (await readGrimoireIndex(user)).entries;
}

async function readGrimoirePins(user: UserId): Promise<readonly GrimoirePin[]> {
  return (await readGrimoireIndex(user)).pinned.map(({ pin }) => pin);
}

async function listPendingGrimoires(
  user: UserId,
): Promise<readonly PendingGrimoire[]> {
  return (await readGrimoireIndex(user)).pending;
}

// The user's own grimoires and those they are a member of, newest first.
async function listGrimoires(user: UserId): Promise<Grimoire[]> {
  const entries = await readGrimoireEntries(user);
  return entries
    .map(({ grimoire }) => grimoire)
    .toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export {
  listGrimoires,
  listPendingGrimoires,
  readGrimoireEntries,
  readGrimoirePins,
};
