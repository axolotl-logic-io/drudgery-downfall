"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import { Button } from "@/web/base/button.tsx";
import { STATUS_CHANGES, type StatusChange } from "@/web/features/goals/goal-status-changes.ts";

/**
 * The statuses that the goal can get when the form is saved. Selecting the
 * chosen one again takes the choice back.
 */
function GoalStatusField({
  status,
  disabled,
}: {
  readonly status: GoalStatus;
  readonly disabled: boolean;
}): JSX.Element | undefined {
  const t = useTranslations();
  const [selected, setSelected] = useState<GoalStatus | undefined>();
  const changes: readonly StatusChange[] = STATUS_CHANGES[status];
  if (changes.length === 0) {
    return undefined;
  }
  const chosen = changes.find(({ next }) => next === selected);
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-medium">{t("goalStatus.change")}</legend>
      <div className="flex flex-wrap gap-2">
        {changes.map(({ next, label }) => {
          const isSelected = next === selected;
          return (
            <Button
              key={next}
              variant="secondary"
              pressed={isSelected}
              disabled={disabled}
              onClick={(): void => {
                setSelected(isSelected ? undefined : next);
              }}
            >
              {t(label)}
            </Button>
          );
        })}
      </div>
      {chosen && <input type="hidden" name="status" value={chosen.next} />}
    </fieldset>
  );
}

export { GoalStatusField };
