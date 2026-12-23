import Link from "next/link";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { Icon } from "@/components/base/icon.tsx";
import { GrimoireSettings } from "@/components/features/grimoires/grimoire-settings.tsx";
import { GrimoireSharingMark } from "@/components/features/grimoires/grimoire-sharing-mark.tsx";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/copy/features/grimoires/grimoire-status.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

function grimoireOverviewBreadcrumb(grimoire: Grimoire): Breadcrumb {
  const isDeleted = grimoire.status === "deleted";
  // Keep the controls mounted when restoring a grimoire removes its last mark.
  let details: Breadcrumb["details"] = null;
  if (isDeleted || grimoire.sharing.kind !== "private") {
    details = (
      <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted">
        {isDeleted && (
          <span className="inline-flex items-center gap-2 rounded-action border border-line/60 bg-secondary-surface px-2 py-0.5 text-foreground before:size-1 before:rotate-45 before:bg-primary">
            {GRIMOIRE_STATUS_COPY.labels.deleted}
          </span>
        )}
        <GrimoireSharingMark sharing={grimoire.sharing} />
      </p>
    );
  }
  return {
    label: grimoire.name,
    details,
    action: (
      <GrimoireSettings
        key={grimoire.id}
        quest={grimoire}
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
