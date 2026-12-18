import Link from "next/link";
import { GrimoireSettings } from "@/client/features/grimoires/grimoire-settings.tsx";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { Breadcrumb } from "@/shared/presentation/breadcrumb.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/shared/presentation/copy/grimoire-status.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { GrimoireSharingMark } from "@/shared/presentation/grimoires/grimoire-sharing-mark.tsx";
import { buttonAppearance } from "@/shared/presentation/ui/button-appearance.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

function grimoireOverviewBreadcrumb(grimoire: Grimoire): Breadcrumb {
  const deleted = grimoire.status === "deleted";
  // Keep the controls mounted when restoring a grimoire removes its last mark.
  let details: Breadcrumb["details"] = null;
  if (deleted || grimoire.sharing.kind !== "private") {
    details = (
      <p className="flex min-w-0 flex-wrap items-center gap-2 text-muted text-sm">
        {deleted && (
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
