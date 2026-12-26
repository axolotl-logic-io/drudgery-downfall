import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import type { SearchParameters } from "@/client/features/grimoires/grimoire-destination.ts";
import { grimoireOverviewBreadcrumb } from "@/client/features/grimoires/grimoire-overview-breadcrumb.tsx";
import { PassageSettings } from "@/client/features/passages/passage-settings.tsx";
import type { Breadcrumb } from "@/client/features/site/breadcrumb.ts";
import {
  type HeaderTrail,
  headerBreadcrumbs,
  publicBreadcrumbs,
} from "@/client/features/site/header-breadcrumbs.ts";
import { HomePlaces } from "@/client/features/site/home-places.tsx";
import { SiteHeader } from "@/client/features/site/site-header.tsx";
import { TrailBand } from "@/client/features/site/trail-band.tsx";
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
  const t = await getTranslations();
  let resolved: HeaderTrail = { breadcrumbs: publicBreadcrumbs(t, path) };
  if (user !== undefined) {
    resolved = await headerBreadcrumbs(user, path, query);
  }
  const breadcrumbs: readonly Breadcrumb[] = resolved.breadcrumbs.map(
    ({ passage, overview, ...item }) => {
      if (overview !== undefined) {
        return grimoireOverviewBreadcrumb(t, overview);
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
    grimoireId: resolved.grimoireId,
    timerFocus,
  });
}

export { HeaderAt };
