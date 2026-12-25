import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { NoticeButton } from "#storybook/shared/site-notice.tsx";
import { NotificationProvider } from "@/components/features/site/notification.tsx";

const COPY_LABEL = "Copy link";
const COPIED_NOTICE = "Link copied to the clipboard.";
const FAILED_NOTICE = "The link could not be copied.";

const meta = preview.meta({
  component: NotificationProvider,
  args: {
    children: null,
  },
});

export const Notice = meta.story({
  render: (): JSX.Element => (
    <NotificationProvider>
      <NoticeButton error={false} label={COPY_LABEL} message={COPIED_NOTICE} />
    </NotificationProvider>
  ),
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: COPY_LABEL }));
    await canvas.findByText(COPIED_NOTICE);
  },
});

export const ErrorNotice = meta.story({
  render: (): JSX.Element => (
    <NotificationProvider>
      <NoticeButton error={true} label={COPY_LABEL} message={FAILED_NOTICE} />
    </NotificationProvider>
  ),
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: COPY_LABEL }));
    await canvas.findByText(FAILED_NOTICE);
  },
});
