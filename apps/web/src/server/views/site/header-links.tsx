import type { JSX } from "react";
import { z } from "zod";
import { PassageSettings } from "@/client/features/passages/passage-settings.tsx";
import { TimerTrailTools } from "@/client/features/timer/timer-trail-tools.tsx";
import { currentUser } from "@/server/auth/current-user.ts";
import { grimoireOverviewBreadcrumb } from "@/server/views/grimoires/grimoire-overview-breadcrumb.tsx";
import {
  type HeaderBreadcrumb,
  headerBreadcrumbs,
  publicBreadcrumbs,
} from "@/server/views/site/header-breadcrumbs.ts";
import { SignedInHeader } from "@/server/views/site/signed-in-header.tsx";
import { GRIMOIRES_SEGMENT } from "@/shared/domain/routes.ts";
import type { Breadcrumb } from "@/shared/presentation/breadcrumb.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

const SECTION = z.string();

// A signed-out visitor gets the trail of a page anyone may open,
// such as a timer link.
async function HeaderLinksAt({
  path,
  section,
  showEssaySettings = false,
  timerFocus = false,
}: {
  readonly path: readonly string[];
  readonly section?: string | string[] | undefined;
  readonly showEssaySettings?: boolean;
  readonly timerFocus?: boolean;
}): Promise<JSX.Element> {
  const user = await currentUser();
  let resolved: readonly HeaderBreadcrumb[];
  if (user === undefined) {
    resolved = publicBreadcrumbs(path);
  } else {
    resolved = await headerBreadcrumbs(user, path, {
      section: SECTION.safeParse(section).data,
      showEssaySettings,
    });
  }
  const timerHome =
    user !== undefined && path.length === 1 && path[0] === "timer";
  const breadcrumbs: readonly Breadcrumb[] = resolved.map(
    ({ essay, overview, timer, timerAccount, ...item }, index) => {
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
      if (essay !== undefined) {
        return {
          ...item,
          action: (
            <div className="ms-auto shrink-0">
              <PassageSettings
                essay={essay.address}
                title={item.label}
                wordGoal={essay.wordGoal}
              />
            </div>
          ),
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
    timerFocus,
  });
}

export { HeaderLinksAt };
