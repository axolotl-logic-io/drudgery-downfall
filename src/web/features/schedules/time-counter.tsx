"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { STEP_BUTTON, STEP_COUNT, STEP_GROUP } from "@/web/features/schedules/step-classes.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

/**
 * How many times a habit was done today, with a button on each side to change
 * it. Every press counts, so the buttons never wait for the one before.
 */
function TimeCounter({
  habit: { text, timesToday },
  onChange,
  className,
}: {
  readonly habit: Pick<Task, "text" | "timesToday">;
  /** Adds a time, or takes one back. */
  readonly onChange: (done: boolean) => void;
  readonly className?: string;
}): JSX.Element {
  const t = useTranslations();
  const isEmpty = timesToday === 0;
  return (
    <span className={mergeClasses(STEP_GROUP, "w-fit shrink-0", className)}>
      {/* It stays in the Tab order at zero, so taking back the last time keeps the focus. */}
      <Button
        variant="cell"
        className={STEP_BUTTON}
        aria-label={t("schedule.takeTime", { text })}
        aria-disabled={isEmpty}
        onClick={(): void => {
          if (!isEmpty) {
            onChange(false);
          }
        }}
      >
        <Icon name="minus" />
      </Button>
      <span className={mergeClasses(STEP_COUNT, "flex flex-col justify-center leading-none")}>
        <span aria-hidden="true">{formatCount(timesToday)}</span>
        <span aria-hidden="true" className="text-xs leading-none font-normal text-muted">
          {t("schedule.today")}
        </span>
        <span className="sr-only" aria-live="polite">
          {t("schedule.timesToday", { count: timesToday })}
        </span>
      </span>
      <Button
        variant="cell"
        className={STEP_BUTTON}
        aria-label={t("schedule.addTime", { text })}
        data-add-time={true}
        onClick={(): void => {
          onChange(true);
        }}
      >
        <Icon name="plus" />
      </Button>
    </span>
  );
}

export { TimeCounter };
