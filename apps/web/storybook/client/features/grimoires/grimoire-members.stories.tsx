import type { Route } from "next";
import { GrimoireMembers } from "@/client/features/grimoires/grimoire-members.tsx";
import type { GrimoirePeople } from "@/shared/contracts/grimoires/membership.ts";
import { GRIMOIRE_ID, USER_ID } from "@/shared/domain/ids.ts";
import preview from "../../../../.storybook/preview.tsx";

const GRIMOIRE = {
  id: GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000551"),
  name: "Seminar Workshop",
};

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

const PRIVATE_PEOPLE: GrimoirePeople = {
  owner: { id: OWNER_ID, displayName: "Ada Lovelace" },
  members: [],
  invited: [],
};

const BACK_ROUTE: Route = `/grimoires/${GRIMOIRE.id}`;

const meta = preview.meta({
  title: "Features/Grimoires/Grimoire Members",
  component: GrimoireMembers,
  parameters: {
    layout: "padded",
  },
  args: {
    quest: GRIMOIRE,
    back: BACK_ROUTE,
  },
});

export const AsOwner = meta.story({
  args: {
    viewer: OWNER_ID,
    people: SHARED_PEOPLE,
  },
});

export const AsMember = meta.story({
  args: {
    viewer: MEMBER_ID,
    people: SHARED_PEOPLE,
  },
});

export const PrivateGrimoire = meta.story({
  args: {
    viewer: OWNER_ID,
    people: PRIVATE_PEOPLE,
  },
});
