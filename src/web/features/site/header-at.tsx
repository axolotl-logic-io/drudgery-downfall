import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import type { SearchParameters } from "@/web/features/goals/goal-destination.ts";
import { goalOverviewBreadcrumb } from "@/web/features/goals/goal-overview-breadcrumb.tsx";
import { PassageSettings } from "@/web/features/passages/passage-settings.tsx";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";
import {
  type HeaderTrail,
  headerBreadcrumbs,
  publicBreadcrumbs,
} from "@/web/features/site/header-breadcrumbs.ts";
import { HomePlaces } from "@/web/features/site/home-places.tsx";
import { SiteHeader } from "@/web/features/site/site-header.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

async function HeaderAt({
  path,
  query,
  timerFocus = false,
}: {
  readonly path: readonly string[];
  readonly query?: SearchParameters;
  readonly timerFocus?: boolean;
}): Promise<JSX.Element> {
  const user = await currentUser();
  if (user !== undefined && path.length === 0) {
    return SiteHeader({ trail: <HomePlaces /> });
  }
  const t = await getTranslations();
  let resolved: HeaderTrail = { breadcrumbs: [] };
  // The Focus Timer hides the header, so its trail would be read for nothing.
  if (!timerFocus) {
    resolved =
      user === undefined
        ? { breadcrumbs: await publicBreadcrumbs(t, path) }
        : await headerBreadcrumbs(user, path, query);
  }
  const breadcrumbs: readonly Breadcrumb[] = resolved.breadcrumbs.map(
    ({ passage, overview, ...item }) => {
      if (overview !== undefined) {
        return goalOverviewBreadcrumb(t, overview);
      }
      if (passage !== undefined) {
        return {
          ...item,
          action: (
            <div className="ms-auto shrink-0">
              <PassageSettings key={passage.id} {...passage.settings} />
            </div>
          ),
        };
      }
      return item;
    },
  );
  return SiteHeader({
    trail: <TrailBand items={breadcrumbs} />,
    showTimerPanel: !(resolved.hasEssayPanel === true || timerFocus),
    goalId: resolved.goalId,
    timerFocus,
  });
}

export { HeaderAt };
