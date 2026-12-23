import type { GrimoirePeople } from "@/domain/features/grimoires/membership.ts";
import { USER_ID } from "@/domain/shared/ids.ts";

// The people of a shared grimoire: its owner, a member, and someone invited.

const OWNER_ID = USER_ID.parse("00000000-0000-4000-8000-000000000561");
const MEMBER_ID = USER_ID.parse("00000000-0000-4000-8000-000000000562");
const INVITED_ID = USER_ID.parse("00000000-0000-4000-8000-000000000563");

const SHARED_PEOPLE: GrimoirePeople = {
  owner: { id: OWNER_ID, displayName: "Ada Lovelace" },
  members: [
    {
      id: MEMBER_ID,
      displayName: "Grace Hopper",
      joinedAt: new Date("2026-03-10T10:00:00Z"),
    },
  ],
  invited: [
    {
      id: INVITED_ID,
      displayName: "mary@example.com",
      invitedAt: new Date("2026-04-09T15:30:00Z"),
    },
  ],
};

export { MEMBER_ID, OWNER_ID, SHARED_PEOPLE };
