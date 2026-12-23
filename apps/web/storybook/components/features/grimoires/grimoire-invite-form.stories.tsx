import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, mocked } from "storybook/test";
import { inviteToGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import { InviteForm } from "@/components/features/grimoires/grimoire-invite-form.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import preview from "../../../../.storybook/preview.tsx";
import { THESIS_ID } from "../../../fixtures/passages.ts";

const EMAIL = "mary@example.com";

async function invite({
  canvas,
  userEvent,
}: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> {
  await userEvent.type(
    canvas.getByRole("textbox", { name: GRIMOIRE_MEMBERS_COPY.emailLabel }),
    EMAIL,
  );
  await userEvent.click(
    canvas.getByRole("button", { name: GRIMOIRE_MEMBERS_COPY.invite }),
  );
}

// The form that invites someone to a grimoire by email.
const meta = preview.meta({
  component: InviteForm,
  tags: ["autodocs"],
  args: { questId: THESIS_ID },
});

export const Blank = meta.story({});

export const Invited = meta.story({
  beforeEach: (): void => {
    mocked(inviteToGrimoireAction).mockResolvedValueOnce({
      kind: "saved",
      message: GRIMOIRE_MEMBERS_COPY.invitationResult.invited(EMAIL),
    });
  },
  play: async (
    context: Pick<StoryContext, "canvas" | "userEvent">,
  ): Promise<void> => {
    await invite(context);
    await expect(
      await context.canvas.findByText(
        GRIMOIRE_MEMBERS_COPY.invitationResult.invited(EMAIL),
      ),
    ).toBeVisible();
    await expect(
      context.canvas.getByRole("textbox", {
        name: GRIMOIRE_MEMBERS_COPY.emailLabel,
      }),
    ).toHaveValue("");
  },
});

export const Refused = meta.story({
  beforeEach: (): void => {
    mocked(inviteToGrimoireAction).mockResolvedValueOnce({
      kind: "problem",
      text: GRIMOIRE_MEMBERS_COPY.inGrimoire(EMAIL),
    });
  },
  play: async (
    context: Pick<StoryContext, "canvas" | "userEvent">,
  ): Promise<void> => {
    await invite(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      GRIMOIRE_MEMBERS_COPY.inGrimoire(EMAIL),
    );
  },
});
