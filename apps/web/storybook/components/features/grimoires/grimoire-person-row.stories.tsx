import type { StoryContext } from "@storybook/nextjs-vite";
import type { ComponentType, JSX } from "react";
import { expect, fn, screen } from "storybook/test";
import { PersonRow } from "@/components/features/grimoires/grimoire-person-row.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { GrimoirePerson } from "@/domain/features/grimoires/membership.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";
import { MEMBER_ID, OWNER_ID } from "../../../fixtures/people.ts";

const OWNER: GrimoirePerson = { id: OWNER_ID, displayName: "Ada Lovelace" };
const MEMBER: GrimoirePerson = { id: MEMBER_ID, displayName: "Grace Hopper" };
const INVITED: GrimoirePerson = {
  id: USER_ID.parse("00000000-0000-4000-8000-000000000564"),
  displayName: "mary@example.com",
};

function listFrame(Story: ComponentType): JSX.Element {
  return (
    <ul>
      <Story />
    </ul>
  );
}

// One person in a grimoire, with the control that takes them out of it.
const meta = preview.meta({
  component: PersonRow,
  tags: ["autodocs"],
  args: {
    person: MEMBER,
    role: "member",
    viewer: OWNER_ID,
    busy: false,
    onRemove: fn(),
  },
  decorators: [listFrame],
});

export const Member = meta.story({});

export const Owner = meta.story({ args: { person: OWNER, role: "owner" } });

export const Invited = meta.story({
  args: { person: INVITED, role: "invited" },
});

export const Viewer = meta.story({ args: { viewer: MEMBER_ID } });

export const Busy = meta.story({ args: { busy: true } });

export const ConfirmRemoval = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: GRIMOIRE_MEMBERS_COPY.removeLabel(MEMBER.displayName),
      }),
    );
    await expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      GRIMOIRE_MEMBERS_COPY.removeConfirm(MEMBER.displayName),
    );
  },
});
