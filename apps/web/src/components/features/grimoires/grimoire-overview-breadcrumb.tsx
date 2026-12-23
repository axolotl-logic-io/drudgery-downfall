import Link from "next/link";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { Icon } from "@/components/base/icon.tsx";
import { GrimoireMarks } from "@/components/features/grimoires/grimoire-marks.tsx";
import { GrimoireSettings } from "@/components/features/grimoires/grimoire-settings.tsx";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

function grimoireOverviewBreadcrumb(grimoire: Grimoire): Breadcrumb {
  // Keep the controls mounted when restoring a grimoire removes its last mark.
  const details: Breadcrumb["details"] =
    grimoire.status === "deleted" || grimoire.sharing.kind !== "private" ? (
      <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted">
        <GrimoireMarks grimoire={grimoire} />
      </p>
    ) : null;
  return {
    label: grimoire.name,
    details,
    action: (
      <GrimoireSettings
        key={grimoire.id}
        grimoire={grimoire}
        membersLink={
          <Link
            href={grimoirePath(grimoire.id, "members")}
            {...buttonAppearance({
              variant: "icon",
              label: GRIMOIRE_MEMBERS_COPY.heading,
            })}
          >
            <Icon name="people" size="choice" />
          </Link>
        }
      />
    ),
  };
}

export { grimoireOverviewBreadcrumb };
