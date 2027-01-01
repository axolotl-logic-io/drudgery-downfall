import { expect, mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { inviteToGoalAction } from "@/actions/features/goals/membership-actions.ts";
import { InviteForm } from "@/web/features/goals/goal-invite-form.tsx";

const EMAIL = "mary@example.com";

async function invite({ canvas, userEvent }: PlayContext): Promise<void> {
  await userEvent.type(canvas.getByRole("textbox", { name: t("goalMembers.emailLabel") }), EMAIL);
  await userEvent.click(canvas.getByRole("button", { name: t("goalMembers.invite") }));
}

const meta = preview.meta({
  component: InviteForm,
  args: { goalId: THESIS_ID },
});

export const Blank = meta.story({});

export const Invited = meta.story({
  beforeEach: (): void => {
    mocked(inviteToGoalAction).mockResolvedValueOnce({
      kind: "saved",
      message: t("goalMembers.invitationResult.invited", { email: EMAIL }),
    });
  },
  play: async (context: PlayContext): Promise<void> => {
    await invite(context);
    await context.canvas.findByText(t("goalMembers.invitationResult.invited", { email: EMAIL }));
  },
});

export const Refused = meta.story({
  beforeEach: (): void => {
    mocked(inviteToGoalAction).mockResolvedValueOnce({
      kind: "problem",
      text: t("goalMembers.inGoal", { email: EMAIL }),
    });
  },
  play: async (context: PlayContext): Promise<void> => {
    await invite(context);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      t("goalMembers.inGoal", { email: EMAIL }),
    );
  },
});
