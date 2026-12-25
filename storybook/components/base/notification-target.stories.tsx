import preview from "#.storybook/preview.tsx";
import { NotificationTarget } from "@/components/base/notification-target.tsx";

const meta = preview.meta({
  component: NotificationTarget,
});

export const NotificationSpot = meta.story({
  render: () => (
    <div className="rounded-box border border-dashed border-line">
      <NotificationTarget className="relative min-h-16" />
    </div>
  ),
});
