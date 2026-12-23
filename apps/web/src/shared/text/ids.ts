import {
  GRIMOIRE_ID,
  type GrimoireId,
  USER_ID,
  type UserId,
} from "@/domain/shared/ids.ts";

// The value as a lowercase UserId, or undefined unless it is a canonical
// UUID.
function parseUserId(value: string): UserId | undefined {
  return USER_ID.safeParse(value).data;
}

// The value as a lowercase QuestId, or undefined unless it is a canonical
// UUID.
function parseGrimoireId(value: string): GrimoireId | undefined {
  return GRIMOIRE_ID.safeParse(value).data;
}

export { parseGrimoireId, parseUserId };
