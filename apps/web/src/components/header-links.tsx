import type { JSX } from "react";
import { z } from "zod";
import { currentUser } from "@/auth/current-user.ts";
import type { Breadcrumb } from "@/components/breadcrumb.ts";
import { grimoireOverviewBreadcrumb } from "@/components/grimoire-overview-breadcrumb.tsx";
import {
  type HeaderBreadcrumb,
  headerBreadcrumbs,
  publicBreadcrumbs,
} from "@/components/header-breadcrumbs.ts";
import { SignedInHeader } from "@/components/signed-in-header.tsx";
import { TimerTrailTools } from "@/components/timer/timer-trail-tools.tsx";
import { GRIMOIRES_SEGMENT } from "@/routes.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

const SECTION = z.string();

// A signed-out visitor gets the trail of a page anyone may open,
// such as a timer link.
async function HeaderLinksAt({
  path,
  section,
}: {
  readonly path: readonly string[];
  readonly section?: string | string[] | undefined;
}): Promise<JSX.Element> {
  const user = await currentUser();
  let resolved: readonly HeaderBreadcrumb[];
  if (user === undefined) {
    resolved = publicBreadcrumbs(path);
  } else {
    resolved = await headerBreadcrumbs(user, path, {
      section: SECTION.safeParse(section).data,
    });
  }
  const timerHome =
    user !== undefined && path.length === 1 && path[0] === "timer";
  const breadcrumbs: readonly Breadcrumb[] = resolved.map(
    ({ overview, timer, timerAccount, ...item }, index) => {
      if (overview !== undefined) {
        return grimoireOverviewBreadcrumb(overview);
      }
      if (timerHome && index === resolved.length - 1) {
        return { ...item, action: <TimerTrailTools /> };
      }
      if (timerAccount !== undefined) {
        let { label } = item;
        if (timerAccount === user?.id) {
          label = TIMER_COPY.ownHeading;
        }
        return {
          ...item,
          label,
          action: <TimerTrailTools account={timerAccount} />,
        };
      }
      if (timer !== undefined) {
        return {
          ...item,
          action: <TimerTrailTools schedule={timer} />,
        };
      }
      return item;
    },
  );
  const compactTitle = path.length === 2 && path[0] === GRIMOIRES_SEGMENT;
  const [, , grimoire] = resolved;
  const hasGrimoirePanel = compactTitle && grimoire !== undefined;
  const hasTimerPreferences =
    timerHome ||
    resolved.some(
      ({ timer, timerAccount }) =>
        timer !== undefined || timerAccount !== undefined,
    );
  return SignedInHeader({
    breadcrumbs,
    compactTitle,
    showTimerPanel: !(hasGrimoirePanel || hasTimerPreferences),
  });
}

export { HeaderLinksAt };
