import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { EmptyText } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { GoalSettings } from "@/web/features/goals/goal-settings.tsx";

/** Why the goal matters, beside the ways to its members and its settings. */
function GoalWhy({
  goal,
}: {
  readonly goal: Pick<Goal, "id" | "name" | "motivation" | "status">;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const { id, motivation = "" } = goal;
  return (
    <section
      aria-labelledby={headingId}
      className="flex items-center gap-4 rounded-sm border border-line bg-card px-5 py-4"
    >
      <div className="min-w-0 flex-1">
        <h2 id={headingId} className="text-sm text-muted">
          {t("goalOverview.why.title")}
        </h2>
        {motivation === "" ? (
          <EmptyText>{t("goalOverview.why.none")}</EmptyText>
        ) : (
          <p className="wrap-anywhere whitespace-pre-line">{motivation}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center">
        <Link
          href={goalPath(id, "members")}
          {...buttonAppearance({
            variant: "icon",
            size: "sm",
            label: t("goalMembers.heading"),
          })}
        >
          <Icon name="people" />
        </Link>
        <GoalSettings key={id} goal={goal} />
      </div>
    </section>
  );
}

export { GoalWhy };
