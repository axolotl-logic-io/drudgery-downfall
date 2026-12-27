"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, type RefObject, useId } from "react";
import { Button } from "@/client/base/button.tsx";
import { ChoiceField } from "@/client/base/choice-input.tsx";
import { DialogChoice, DialogStepFoot } from "@/client/base/dialog-steps.tsx";
import { TextField } from "@/client/base/field.tsx";
import { Icon } from "@/client/base/icon.tsx";
import {
  ONE_OFF,
  type RepeatChoice,
} from "@/client/features/quick-add/quick-add-steps.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";

function TaskStep({
  text,
  problem,
  inputRef,
  onWrite,
  repeat,
  onRepeat,
  checkedOff,
  onCheckedOff,
}: {
  readonly text: string;
  readonly problem: string | undefined;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly onWrite: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly repeat: RepeatChoice;
  readonly onRepeat: (repeat: RepeatChoice) => void;
  readonly checkedOff: boolean;
  readonly onCheckedOff: (event: ChangeEvent<HTMLInputElement>) => void;
}): JSX.Element {
  const t = useTranslations();
  const groupId = useId();
  return (
    <>
      <TextField
        label={t("taskWords.task")}
        hint={t("forms.characterLimit", { max: TASK_LINE_MAX })}
        autoComplete="off"
        data-step-start={true}
        name="text"
        value={text}
        onChange={onWrite}
        error={problem}
        ref={inputRef}
      />
      <fieldset className="m-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0 sm:grid-cols-4">
        <legend className="mb-2 p-0 text-sm font-medium">
          {t("quickAdd.howOften")}
        </legend>
        <DialogChoice<RepeatChoice>
          group={groupId}
          value={ONE_OFF}
          checked={repeat === ONE_OFF}
          name={t("cadence.oneOff")}
          onChoose={onRepeat}
        />
        {CADENCES.map((cadence) => (
          <DialogChoice<RepeatChoice>
            key={cadence}
            group={groupId}
            value={cadence}
            checked={repeat === cadence}
            name={t(`cadence.${cadence}.label`)}
            onChoose={onRepeat}
          />
        ))}
      </fieldset>
      <ChoiceField
        type="checkbox"
        name="checkedOff"
        label={t("quickAdd.checkedOffLabel")}
        hint={t("quickAdd.checkedOffHint")}
        checked={checkedOff}
        onChange={onCheckedOff}
      />
      <DialogStepFoot>
        <Button type="submit">
          {t("quickAdd.toGrimoire")}
          <Icon name="chevron-right" />
        </Button>
      </DialogStepFoot>
    </>
  );
}

export { TaskStep };
