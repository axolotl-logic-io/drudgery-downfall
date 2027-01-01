"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, useId } from "react";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";
import type { QuickAddGoal } from "@/domain/features/quick-add/quick-add.ts";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";
import { Button } from "@/web/base/button.tsx";
import { ChoiceField } from "@/web/base/choice-input.tsx";
import { DialogChoice, DialogStepFoot } from "@/web/base/dialog-steps.tsx";
import { LabelField } from "@/web/features/passages/label-field.tsx";
import { ScheduleFields } from "@/web/features/schedules/schedule-fields.tsx";

function CollectionStep({
  goal: { name: goalName, passages, labels },
  chosen,
  onChoose,
  schedule,
  onSchedule,
  label,
  labelProblem,
  onLabel,
  checkedOff,
  onCheckedOff,
  busy,
}: {
  readonly goal: QuickAddGoal;
  readonly chosen: ListPassageKind;
  readonly onChoose: (kind: ListPassageKind) => void;
  readonly schedule: Schedule;
  readonly onSchedule: (schedule: Schedule) => void;
  readonly label: string;
  readonly labelProblem: string | undefined;
  readonly onLabel: (label: string) => void;
  readonly checkedOff: boolean;
  readonly onCheckedOff: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly busy: boolean;
}): JSX.Element {
  const t = useTranslations();
  const collectionId = useId();
  return (
    <>
      <fieldset className="m-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0 sm:grid-cols-3">
        <legend className="mb-2 p-0 text-sm font-medium wrap-anywhere">
          {t("quickAdd.collectionLegend", { goal: goalName })}
        </legend>
        {passages.map(({ id, type }) => (
          <DialogChoice<ListPassageKind>
            key={id}
            group={collectionId}
            value={type}
            checked={type === chosen}
            icon={`list-${type}`}
            name={t(`passages.kinds.${type}`)}
            hint={t(`quickAdd.tiles.${type}`)}
            onChoose={onChoose}
          />
        ))}
      </fieldset>
      <ScheduleFields kind={chosen} schedule={schedule} onChange={onSchedule} disabled={busy} />
      <LabelField
        labels={labels}
        value={label}
        onChange={onLabel}
        error={labelProblem}
        readOnly={busy}
      />
      {chosen !== "tally" && (
        <ChoiceField
          type="checkbox"
          name="checkedOff"
          label={t("quickAdd.checkedOffLabel")}
          hint={t("quickAdd.checkedOffHint")}
          checked={checkedOff}
          onChange={onCheckedOff}
        />
      )}
      <DialogStepFoot>
        <Button
          busy={busy}
          className="grid grid-cols-quick-add-action before:col-start-1 before:row-start-1"
          type="submit"
        >
          <span
            aria-hidden={busy}
            className="col-span-2 col-start-1 row-start-1 aria-hidden:invisible"
          >
            {t("quickAdd.save")}
          </span>
          <span aria-hidden={!busy} className="col-start-2 row-start-1 aria-hidden:invisible">
            {t("quickAdd.saving")}
          </span>
        </Button>
      </DialogStepFoot>
    </>
  );
}

export { CollectionStep };
