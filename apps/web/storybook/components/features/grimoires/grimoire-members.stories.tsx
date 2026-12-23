import { GrimoireMembers } from "@/components/features/grimoires/grimoire-members.tsx";
import type { GrimoirePeople } from "@/domain/features/grimoires/membership.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  MEMBER_ID,
  OWNER_ID,
  SHARED_PEOPLE,
} from "../../../fixtures/people.ts";

const GRIMOIRE = {
  id: GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000551"),
  name: "Seminar Workshop",
};

const PRIVATE_PEOPLE: GrimoirePeople = {
  owner: { id: OWNER_ID, displayName: "Ada Lovelace" },
  members: [],
  invited: [],
};

const meta = preview.meta({
  component: GrimoireMembers,
  parameters: {
    layout: "padded",
  },
  args: {
    grimoire: GRIMOIRE,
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
