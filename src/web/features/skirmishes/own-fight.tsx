import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { TimeZone } from "@/domain/features/accounts/time-zone.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import type { SkirmishPin } from "@/domain/features/skirmishes/skirmish-pins.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import type { Home } from "@/server/features/home/home-reads.ts";
import type { SkirmishView, SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import { InboxItems } from "@/web/features/inbox/inbox-items.tsx";
import { inboxWidget } from "@/web/features/inbox/inbox-widget.tsx";
import { LiveSkirmish } from "@/web/features/skirmishes/live-skirmish.tsx";

/** The fight that the user is in, with their tasks. */
function OwnFight({
  skirmish: { view, viewer },
  activity: { experience, health, potions },
  home,
  pins,
  timeZone,
}: {
  readonly skirmish: { readonly view: SkirmishView; readonly viewer: SkirmishViewer };
  readonly activity: Pick<Activity, "experience" | "health" | "potions">;
  readonly home: Home;
  readonly pins: readonly SkirmishPin[];
  readonly timeZone: TimeZone;
}): JSX.Element {
  const t = useTranslations();
  return (
    <InboxItems items={inboxItems(home)}>
      <LiveSkirmish
        activity={{ experience, health, potions }}
        initial={view}
        savedPins={pins}
        tasks={inboxWidget(t, home.moveGoals)}
        timeZone={timeZone}
        viewer={viewer}
      />
    </InboxItems>
  );
}

export { OwnFight };
