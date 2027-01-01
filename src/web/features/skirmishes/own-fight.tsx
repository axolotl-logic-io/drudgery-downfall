import type { JSX } from "react";
import type { Activity } from "@/domain/features/health/health.ts";
import type { SkirmishPin } from "@/domain/features/skirmishes/skirmish-pins.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import type { Home } from "@/server/features/home/home-reads.ts";
import type { SkirmishView, SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import { InboxCount, InboxItems } from "@/web/features/inbox/inbox-items.tsx";
import { LiveSkirmish } from "@/web/features/skirmishes/live-skirmish.tsx";

/** The fight that the user is in, with their tasks. */
function OwnFight({
  skirmish: { view, viewer },
  activity: { health, potions },
  home,
  pins,
}: {
  readonly skirmish: { readonly view: SkirmishView; readonly viewer: SkirmishViewer };
  readonly activity: Pick<Activity, "health" | "potions">;
  readonly home: Home;
  readonly pins: readonly SkirmishPin[];
}): JSX.Element {
  return (
    <InboxItems items={inboxItems(home)}>
      <LiveSkirmish
        activity={{ health, potions }}
        initial={view}
        savedPins={pins}
        tasks={{
          body: <HomeInbox moveGoals={home.moveGoals} />,
          detail: <InboxCount />,
        }}
        viewer={viewer}
      />
    </InboxItems>
  );
}

export { OwnFight };
