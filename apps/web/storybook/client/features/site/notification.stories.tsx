import type { StoryContext } from "@storybook/nextjs-vite";
import type { JSX } from "react";
import { NotificationProvider } from "@/client/features/site/notification.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { NoticeButton } from "../../../fixtures/site-notice.tsx";

const COPY_LABEL = "Copy link";
const COPIED_NOTICE = "Link copied to the clipboard.";
const FAILED_NOTICE = "The link could not be copied.";

// The bar that shows a message from any control on the page, such as a
// button that calls useNotification(). A notice closes with its close button.
const meta = preview.meta({
  title: "Features/Site/Notification",
  component: NotificationProvider,
  tags: ["autodocs"],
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
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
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
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: COPY_LABEL }));
    await canvas.findByText(FAILED_NOTICE);
  },
});
