import type { JSX } from "react";
import type { SearchParameters } from "@/components/features/grimoires/grimoire-destination.ts";
import { grimoireOverviewBreadcrumb } from "@/components/features/grimoires/grimoire-overview-breadcrumb.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import {
  type HeaderTrail,
  headerBreadcrumbs,
  publicBreadcrumbs,
} from "@/components/features/site/header-breadcrumbs.ts";
import { HomePlaces } from "@/components/features/site/home-places.tsx";
import { SiteHeader } from "@/components/features/site/site-header.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { currentUser } from "@/server/features/accounts/current-user.ts";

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
  let resolved: HeaderTrail = {
    breadcrumbs: publicBreadcrumbs(path),
    hasGrimoire: false,
  };
  if (user !== undefined) {
    resolved = await headerBreadcrumbs(user, path, query);
  }
  const breadcrumbs: readonly Breadcrumb[] = resolved.breadcrumbs.map(
    ({ essay, overview, ...item }) => {
      if (overview !== undefined) {
        return grimoireOverviewBreadcrumb(overview);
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
  return SiteHeader({
    trail: <TrailBand items={breadcrumbs} />,
    showTimerPanel: !(resolved.hasGrimoire || timerFocus),
    timerFocus,
  });
}

export { HeaderAt };
