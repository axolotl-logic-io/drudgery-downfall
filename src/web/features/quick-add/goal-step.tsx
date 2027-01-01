"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import type { GoalSharing } from "@/domain/features/goals/membership.ts";
import type { QuickAddGoal } from "@/domain/features/quick-add/quick-add.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogChoice, DialogStepFoot } from "@/web/base/dialog-steps.tsx";
import { Icon } from "@/web/base/icon.tsx";

function sharingHint(t: Translate, sharing: GoalSharing): string | undefined {
  switch (sharing.kind) {
    case "shared":
      return t("goalSharing.marks.shared");
    case "joined":
      return t("goalSharing.marks.joined", { owner: sharing.owner });
    default:
      return undefined;
  }
}

function GoalStep({
  goals,
  chosen,
  text,
  onChoose,
}: {
  readonly goals: readonly QuickAddGoal[];
  readonly chosen: GoalId | undefined;
  readonly text: string;
  readonly onChoose: (goalId: GoalId) => void;
}): JSX.Element {
  const t = useTranslations();
  const groupId = useId();
  return (
    <>
      <fieldset className="m-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-medium">
          <span className="line-clamp-2 wrap-anywhere">{t("quickAdd.goalLegend", { text })}</span>
        </legend>
        {goals.map(({ id, name, sharing }) => (
          <DialogChoice
            key={id}
            group={groupId}
            value={id}
            checked={id === chosen}
            icon="goal"
            name={name}
            hint={sharingHint(t, sharing)}
            onChoose={onChoose}
          />
        ))}
      </fieldset>
      <DialogStepFoot>
        <Button type="submit">
          {t("quickAdd.toCollection")}
          <Icon name="chevron-right" />
        </Button>
      </DialogStepFoot>
    </>
  );
}

export { GoalStep };
