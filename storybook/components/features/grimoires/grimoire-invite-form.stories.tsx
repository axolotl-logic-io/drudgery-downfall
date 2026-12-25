import { expect, mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { inviteToGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import { InviteForm } from "@/components/features/grimoires/grimoire-invite-form.tsx";

const EMAIL = "mary@example.com";

async function invite({ canvas, userEvent }: PlayContext): Promise<void> {
  await userEvent.type(
    canvas.getByRole("textbox", { name: t("grimoireMembers.emailLabel") }),
    EMAIL,
  );
  await userEvent.click(
    canvas.getByRole("button", { name: t("grimoireMembers.invite") }),
  );
}

const meta = preview.meta({
  component: InviteForm,
  args: { grimoireId: THESIS_ID },
});

export const Blank = meta.story({});

export const Invited = meta.story({
  beforeEach: (): void => {
    mocked(inviteToGrimoireAction).mockResolvedValueOnce({
      kind: "saved",
      message: t("grimoireMembers.invitationResult.invited", { email: EMAIL }),
    });
  },
  play: async (context: PlayContext): Promise<void> => {
    await invite(context);
    await context.canvas.findByText(
      t("grimoireMembers.invitationResult.invited", { email: EMAIL }),
    );
  },
});

export const Refused = meta.story({
  beforeEach: (): void => {
    mocked(inviteToGrimoireAction).mockResolvedValueOnce({
      kind: "problem",
      text: t("grimoireMembers.inGrimoire", { email: EMAIL }),
    });
  },
  play: async (context: PlayContext): Promise<void> => {
    await invite(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      t("grimoireMembers.inGrimoire", { email: EMAIL }),
    );
  },
});
