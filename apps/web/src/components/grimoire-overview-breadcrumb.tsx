import Link from "next/link";
import type { Breadcrumb } from "@/components/breadcrumb.ts";
import { GrimoireSettings } from "@/components/grimoire-settings.tsx";
import { GrimoireSharingMark } from "@/components/grimoire-sharing-mark.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import type { Grimoire } from "@/grimoires/store.ts";
import { grimoirePath } from "@/routes.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/ui/copy/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/ui/copy/grimoire-status.ts";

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
          <Button asChild={true} variant="quiet" className="shrink-0 px-0">
            <Link
              href={grimoirePath(grimoire.id, "members")}
              aria-label={GRIMOIRE_MEMBERS_COPY.heading}
              title={GRIMOIRE_MEMBERS_COPY.heading}
            >
              <Icon name="people" size="choice" />
            </Link>
          </Button>
        }
      />
    ),
  };
}

export { grimoireOverviewBreadcrumb };
