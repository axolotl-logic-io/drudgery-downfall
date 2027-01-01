import type { JSX } from "react";
import type { Activity } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { inboxTasks } from "@/rules/features/inbox/inbox.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { readSkirmishPins } from "@/server/features/pins/widget-pin-reads.ts";
import type { OwnSkirmish } from "@/server/features/skirmishes/skirmish-reads.ts";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import { InboxTasks, UnsnoozeTasks } from "@/web/features/inbox/inbox-tasks.tsx";
import { LiveSkirmish } from "@/web/features/skirmishes/live-skirmish.tsx";

/** The fight that the user is in, with their tasks. */
async function OwnFight({
  user,
  skirmish: { view, viewer },
  activity,
}: {
  readonly user: UserId;
  readonly skirmish: OwnSkirmish;
  readonly activity: Activity;
}): Promise<JSX.Element> {
  const [{ streaks, oneOffs, snoozes, usualPlaces, moveGrimoires }, pins] = await Promise.all([
    readHome(user),
    readSkirmishPins(user),
  ]);
  return (
    <InboxTasks tasks={inboxTasks({ streaks, oneOffs, snoozes, usualPlaces })}>
      <LiveSkirmish
        activity={{ health: activity.health, potions: activity.potions }}
        initial={view}
        savedPins={pins}
        tasks={{
          body: <HomeInbox moveGrimoires={moveGrimoires} />,
          detail: <UnsnoozeTasks />,
        }}
        viewer={viewer}
      />
    </InboxTasks>
  );
}

export { OwnFight };
