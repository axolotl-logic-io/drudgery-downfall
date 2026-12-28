import Link from "next/link";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Translate } from "@/i18n/translate.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Icon } from "@/web/base/icon.tsx";
import { GrimoireMarks } from "@/web/features/grimoires/grimoire-marks.tsx";
import { GrimoireSettings } from "@/web/features/grimoires/grimoire-settings.tsx";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";

function grimoireOverviewBreadcrumb(
  t: Translate,
  grimoire: Grimoire,
): Breadcrumb {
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
              label: t("grimoireMembers.heading"),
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
