import { NotificationTarget } from "@/client/shared/notification-target.tsx";
import preview from "../../../.storybook/preview.tsx";

// The spot where a notification shows while a modal makes the rest of the page
// inert.
const meta = preview.meta({
  title: "Shared UI/Notification Target",
  component: NotificationTarget,
  tags: ["autodocs"],
});

export const NotificationSpot = meta.story({
  render: () => (
    <NotificationTarget className="relative min-h-16 rounded-box border border-line border-dashed" />
  ),
});
