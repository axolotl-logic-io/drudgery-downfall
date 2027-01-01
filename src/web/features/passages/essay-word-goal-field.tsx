"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, type RefObject, useState } from "react";
import { ESSAY_WORD_GOAL } from "@/domain/features/essays/essay-goal.ts";
import { ESSAY_WORD_GOAL_MAX, WORDS_PER_PARAGRAPH } from "@/shared/constants/essays.ts";
import { TextField } from "@/web/base/field.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { paragraphGoal } from "@/web/features/essays/essay-goal.ts";

function EssayWordGoalField({
  goalRef,
  error,
  initialValue,
}: {
  readonly goalRef: RefObject<HTMLInputElement | null>;
  readonly error: string | undefined;
  readonly initialValue: string;
}): JSX.Element {
  const t = useTranslations();
  const [value, setValue] = useState(initialValue);
  function change(event: ChangeEvent<HTMLInputElement>): void {
    setValue(event.currentTarget.value);
  }
  const { data: wordGoal } = ESSAY_WORD_GOAL.safeParse(value);
  const preview =
    wordGoal !== undefined && wordGoal !== null
      ? t("essay.paragraphGoalPreview", {
          count: paragraphGoal(wordGoal),
          words: WORDS_PER_PARAGRAPH,
        })
      : "";
  return (
    <div className="grid gap-1">
      <TextField
        ref={goalRef}
        label={t("essay.wordGoal")}
        hint={t("essay.wordGoalHint")}
        error={error}
        name="wordGoal"
        type="number"
        inputMode="numeric"
        min={1}
        max={ESSAY_WORD_GOAL_MAX}
        step={1}
        value={value}
        onChange={change}
      />
      <FieldHint className="min-h-5" aria-live="polite">
        {preview}
      </FieldHint>
    </div>
  );
}

export { EssayWordGoalField };
