import { mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { INBOX_TASKS } from "#storybook/shared/inbox.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { HomeInbox } from "@/components/features/inbox/home-inbox.tsx";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";

const meta = preview.meta({
  component: HomeInbox,
  parameters: {
    layout: "padded",
  },
  args: { tasks: INBOX_TASKS },
});

export const Default = meta.story({});

export const SnoozeFailed = meta.story({
  beforeEach: (): void => {
    mocked(changeSnoozesAction).mockRejectedValueOnce(new Error("No answer"));
  },
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: INBOX_COPY.snoozeTask("Morning walk"),
      }),
    );
    await canvas.findByText(INBOX_COPY.failed);
  },
});
