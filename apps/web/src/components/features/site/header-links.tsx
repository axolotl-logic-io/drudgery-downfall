import type { JSX } from "react";
import { z } from "zod";
import { grimoireOverviewBreadcrumb } from "@/components/features/grimoires/grimoire-overview-breadcrumb.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import {
  type HeaderBreadcrumb,
  headerBreadcrumbs,
  publicBreadcrumbs,
} from "@/components/features/site/header-breadcrumbs.ts";
import { HomePlaces } from "@/components/features/site/home-places.tsx";
import { SignedInHeader } from "@/components/features/site/signed-in-header.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { currentUser } from "@/server/auth/current-user.ts";
import { GRIMOIRES_SEGMENT } from "@/shared/constants/routes.ts";

const SECTION = z.string();

// A signed-out visitor gets the trail of a page anyone may open,
// such as a timer link.
async function HeaderLinksAt({
  path,
  section,
  showEssaySettings = false,
  exporting = false,
  timerFocus = false,
}: {
  readonly path: readonly string[];
  readonly section?: string | string[] | undefined;
  readonly showEssaySettings?: boolean;
  readonly exporting?: boolean;
  readonly timerFocus?: boolean;
}): Promise<JSX.Element> {
  const user = await currentUser();
  // Home's band links to the places under it instead of naming it.
  if (user !== undefined && path.length === 0) {
    return SignedInHeader({ trail: <HomePlaces /> });
  }
  let resolved: readonly HeaderBreadcrumb[];
  if (user === undefined) {
    resolved = publicBreadcrumbs(path);
  } else {
    resolved = await headerBreadcrumbs(user, path, {
      section: SECTION.safeParse(section).data,
      showEssaySettings,
      exporting,
    });
  }
  const breadcrumbs: readonly Breadcrumb[] = resolved.map(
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
  const [, , grimoire] = resolved;
  const hasGrimoirePanel =
    path.length === 2 &&
    path[0] === GRIMOIRES_SEGMENT &&
    grimoire !== undefined;
  // The Focus Timer hides the header, so its page shows the Timer panel.
  return SignedInHeader({
    trail: <TrailBand items={breadcrumbs} />,
    showTimerPanel: !hasGrimoirePanel && timerFocus !== true,
    timerFocus,
  });
}

export { HeaderLinksAt };
