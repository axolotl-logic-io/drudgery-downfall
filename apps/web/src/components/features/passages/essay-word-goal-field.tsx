"use client";

import {
  type ChangeEvent,
  type JSX,
  type RefObject,
  useCallback,
  useState,
} from "react";
import { TextField } from "@/components/base/field.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { paragraphGoal } from "@/components/features/essays/essay-goal.ts";
import { MAX_ESSAY_WORD_GOAL } from "@/constants/features/essays/essays.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { ESSAY_WORD_GOAL } from "@/domain/features/essays/essay-goal.ts";

function EssayWordGoalField({
  goalRef,
  initialValue,
}: {
  readonly goalRef: RefObject<HTMLInputElement | null>;
  readonly initialValue: string;
}): JSX.Element {
  const [value, setValue] = useState(initialValue);
  const change = useCallback((event: ChangeEvent<HTMLInputElement>): void => {
    setValue(event.currentTarget.value);
  }, []);
  const { data: wordGoal } = ESSAY_WORD_GOAL.safeParse(value);
  let preview = "";
  if (wordGoal !== undefined && wordGoal !== null) {
    preview = ESSAY_COPY.paragraphGoalPreview(paragraphGoal(wordGoal));
  }
  return (
    <div className="grid gap-1">
      <TextField
        ref={goalRef}
        label={ESSAY_COPY.wordGoal}
        hint={ESSAY_COPY.wordGoalHint}
        name="wordGoal"
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_ESSAY_WORD_GOAL}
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
