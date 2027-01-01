"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, useLayoutEffect, useState } from "react";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Card } from "@/web/base/card.tsx";
import { Notice } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { SectionLabel } from "@/web/base/section-label.tsx";
import { GoalMarks } from "@/web/features/goals/goal-marks.tsx";
import { GoalTitle } from "@/web/features/goals/goal-title.tsx";
import { SuggestedItem } from "@/web/features/goals/suggested-item.tsx";

function GoalCard({
  goal,
  suggestion,
  onChange,
}: {
  readonly goal: Goal;
  readonly suggestion: InboxItem | undefined;
  readonly onChange: () => void;
}): JSX.Element {
  const t = useTranslations();
  const isActive = goal.status === "active";
  return (
    <Card as="div" tone={isActive ? "plain" : "muted"} className="flex h-full flex-col gap-3 p-4">
      <h2 className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <GoalTitle goal={goal} />
        <GoalMarks goal={goal} />
      </h2>
      {isActive && (
        <div className="flex min-h-12 items-center">
          {suggestion === undefined ? (
            <p className="text-sm text-muted">{t("goalsPage.nothingLeft")}</p>
          ) : (
            <div className="min-w-0">
              <SectionLabel>{t("goalsPage.suggested")}</SectionLabel>
              <SuggestedItem key={suggestion.id} item={suggestion} onChange={onChange} />
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

/** Puts the goals in an order from before, and the ones that it doesn't have last. */
function inKeptOrder(goals: readonly Goal[], order: readonly GoalId[]): readonly Goal[] {
  const places = new Map(order.map((id, place) => [id, place]));
  return goals.toSorted(
    (one, other) => (places.get(one.id) ?? order.length) - (places.get(other.id) ?? order.length),
  );
}

/** A card for each goal, with one thing to do for each active one. */
function GoalCards({
  goals,
  suggestions,
}: {
  /** The goals with the newest activity come first. */
  readonly goals: readonly Goal[];
  /** At most one item for each goal. */
  readonly suggestions: readonly InboxItem[];
}): JSX.Element {
  const t = useTranslations();
  const [showHidden, setShowHidden] = useState<boolean>(false);
  // The goal that someone works on becomes the newest one. Its card stays where
  // it is until they leave the page.
  const [order, setOrder] = useState<readonly GoalId[] | undefined>();
  useLayoutEffect(
    () => (): void => {
      setOrder(undefined);
    },
    [],
  );
  function keepOrder(): void {
    setOrder((kept) => kept ?? goals.map(({ id }) => id));
  }
  const ordered = order === undefined ? goals : inKeptOrder(goals, order);
  const active = ordered.filter(({ status }) => status === "active");
  const others = ordered.filter(({ status }) => status !== "active");
  const shown = showHidden ? [...active, ...others] : active;
  const suggestionOf = new Map(suggestions.map((item) => [item.goal.id, item]));
  const button = t("newGoal.open");
  return (
    <>
      {shown.length === 0 ? (
        <Notice>
          {others.length > 0
            ? t("goalsPage.allHidden", { show: t("goalsPage.showHidden"), button })
            : t("goalsPage.none", { button })}
        </Notice>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((goal) => (
            <li key={goal.id} className="min-w-0">
              <GoalCard goal={goal} suggestion={suggestionOf.get(goal.id)} onChange={keepOrder} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={NEW_GOAL_PATH}
          {...buttonAppearance({ variant: "secondary", size: "sm", className: "shrink-0" })}
        >
          <Icon name="plus" />
          {button}
        </Link>
        {others.length > 0 && (
          <Button
            variant="link"
            size="sm"
            aria-expanded={showHidden}
            onClick={(): void => {
              setShowHidden((was) => !was);
            }}
          >
            {showHidden ? t("goalsPage.hideHidden") : t("goalsPage.showHidden")}
          </Button>
        )}
      </div>
    </>
  );
}

export { GoalCards };
