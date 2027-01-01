"use client";

import { useTranslations } from "next-intl";
import type { ChangeEvent, JSX, RefObject } from "react";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogStepFoot } from "@/web/base/dialog-steps.tsx";
import { TextField } from "@/web/base/field.tsx";
import { Icon } from "@/web/base/icon.tsx";

function TextStep({
  text,
  problem,
  inputRef,
  onWrite,
}: {
  readonly text: string;
  readonly problem: string | undefined;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly onWrite: (event: ChangeEvent<HTMLInputElement>) => void;
}): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <p className="text-muted">{t("passages.taskDefinition")}</p>
      <TextField
        label={t("quickAdd.text")}
        hint={t("forms.characterLimit", { max: TASK_LINE_MAX })}
        autoComplete="off"
        data-step-start={true}
        name="text"
        value={text}
        onChange={onWrite}
        error={problem}
        ref={inputRef}
      />
      <DialogStepFoot>
        <Button type="submit">
          {t("quickAdd.toGoal")}
          <Icon name="chevron-right" />
        </Button>
      </DialogStepFoot>
    </>
  );
}

export { TextStep };
