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
    },
  ],
  invited: [
    {
      id: INVITED_ID,
      displayName: "mary@example.com",
    },
  ],
};

export { MEMBER_ID, OWNER_ID, SHARED_PEOPLE };
