import type { JSX } from "react";
import { currentUser } from "@/auth/current-user.ts";
import type { Breadcrumb } from "@/components/breadcrumb.ts";
import {
  type HeaderBreadcrumb,
  headerBreadcrumbs,
  publicBreadcrumbs,
} from "@/components/header-breadcrumbs.ts";
import { SignedInHeader } from "@/components/signed-in-header.tsx";
import {
  TimerScheduleLabel,
  TimerTrailTools,
} from "@/components/timer/timer-trail-tools.tsx";

// A signed-out visitor gets the trail of a page anyone may open,
// such as a timer link's, and no other. A quest names the quest a
// Badlands page was opened for.
async function HeaderLinksAt({
  path,
  quest: questId,
  section,
}: {
  readonly path: readonly string[];
  readonly quest?: string | undefined;
  readonly section?: string | undefined;
}): Promise<JSX.Element> {
  const user = await currentUser();
  let resolved: readonly HeaderBreadcrumb[];
  if (user === undefined) {
    resolved = await publicBreadcrumbs(path);
  } else {
    resolved = await headerBreadcrumbs(user, path, { quest: questId, section });
  }
  const timerHome =
    user !== undefined && path.length === 1 && path[0] === "timer";
  const breadcrumbs: readonly Breadcrumb[] = resolved.map(
    ({ timer, ...item }, index) => {
      if (timerHome && index === resolved.length - 1) {
        return { ...item, action: <TimerTrailTools /> };
      }
      if (timer !== undefined) {
        return {
          ...item,
          action: <TimerTrailTools schedule={timer} />,
          displayLabel: <TimerScheduleLabel schedule={timer} />,
        };
      }
      return item;
    },
  );
  const compactTitle = path.length === 2 && path[0] === "quests";
  const [, , quest] = resolved;
  const hasQuestPanel = compactTitle && quest !== undefined;
  const hasTimerPreferences =
    timerHome || resolved.some(({ timer }) => timer !== undefined);
  return SignedInHeader({
    breadcrumbs,
    compactTitle,
    showTimerPanel: !(hasQuestPanel || hasTimerPreferences),
  });
}

export { HeaderLinksAt };
