"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, type SubmitEvent, useEffect, useState } from "react";
import {
  type ListPassage,
  type ListPassageKind,
  TASK_TEXT,
} from "@/domain/features/passages/passage.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import type { QuickAddGoal, QuickAddRequest } from "@/domain/features/quick-add/quick-add.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { firstSchedule } from "@/rules/features/schedules/schedule.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { DialogStepForm } from "@/web/base/dialog-steps.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { type ValidateText, validateLabel } from "@/web/features/passages/task-editor.ts";
import { usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import { useTaskText } from "@/web/features/passages/use-task-text.ts";
import { CollectionStep } from "@/web/features/quick-add/collection-step.tsx";
import { GoalStep } from "@/web/features/quick-add/goal-step.tsx";
import type { QuickAddStep } from "@/web/features/quick-add/quick-add-steps.ts";
import { TextStep } from "@/web/features/quick-add/text-step.tsx";
import type { ActionNotice, ActionOutcome } from "@/web/shared/use-action.ts";

function validateQuickAdd(t: Translate, text: string): ReturnType<ValidateText> {
  const checked = TASK_TEXT.safeParse(text);
  if (!checked.success) {
    const [issue] = checked.error.issues;
    return {
      problem: t("quickAdd.problem", {
        problem: issue?.message ?? "missing",
        max: TASK_LINE_MAX,
      }),
    };
  }
  return { text: checked.data };
}

function QuickAddForm({
  goals,
  initialGoalId,
  step,
  onStep,
  onSave,
  clearNotice,
  busy,
}: {
  readonly goals: readonly QuickAddGoal[];
  readonly initialGoalId: GoalId | undefined;
  readonly step: QuickAddStep;
  readonly onStep: (step: QuickAddStep) => void;
  readonly onSave: (
    request: QuickAddRequest,
    outcome: ActionOutcome<SavedPassageChange>,
  ) => Promise<boolean>;
  readonly clearNotice: () => void;
  readonly busy: boolean;
}): JSX.Element {
  const t = useTranslations();
  const [chosenGoal, setChosenGoal] = useState(initialGoalId);
  const [chosenKind, setChosenKind] = useState<ListPassageKind>("task");
  const [schedule, setSchedule] = useState(() => firstSchedule(chosenKind));
  const [label, setLabel] = useState("");
  const [labelProblem, setLabelProblem] = useState<string | undefined>();
  const [checkedOff, setCheckedOff] = useState<boolean>(false);
  const [problem, setProblem] = useState<string | undefined>();
  const { text, invalid, inputRef, write, check, reset } = useTaskText((entered) =>
    validateQuickAdd(t, entered),
  );
  const { noticeOf } = usePassageChangeAction();
  useEffect(() => clearNotice, [clearNotice]);
  const goal = goals.find(({ id }) => id === chosenGoal);

  function chooseGoal(id: GoalId): void {
    setChosenGoal(id);
    setProblem(undefined);
  }
  function chooseKind(kind: ListPassageKind): void {
    setChosenKind(kind);
    setSchedule(firstSchedule(kind));
    setProblem(undefined);
  }
  function writeLabel(written: string): void {
    setLabel(written);
    setLabelProblem(undefined);
    setProblem(undefined);
  }
  function changeCheckedOff(event: ChangeEvent<HTMLInputElement>): void {
    setCheckedOff(event.target.checked);
  }
  async function add(
    { id, name: goalName }: QuickAddGoal,
    { id: passageId, type }: ListPassage,
    added: Pick<QuickAddRequest, "text" | "label">,
  ): Promise<void> {
    setProblem(undefined);
    const place = { goal: goalName, collection: t(`passages.kinds.${type}`) };
    const isCheckedOff = checkedOff && type !== "tally";
    const wasSaved = await onSave(
      {
        goalId: id,
        passageId,
        ...added,
        schedule,
        ...(isCheckedOff && { checkedOff: true }),
      },
      {
        onProblem: (refusal: ShownProblem): void => {
          setProblem(refusal.text);
        },
        notice: (saved: SavedPassageChange): ActionNotice =>
          noticeOf(
            isCheckedOff ? t("quickAdd.savedCheckedOff", place) : t("quickAdd.saved", place),
            saved,
          ),
      },
    );
    if (wasSaved) {
      reset();
      setSchedule(firstSchedule(type));
      setLabel("");
      setCheckedOff(false);
      onStep("text");
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) {
      return;
    }
    const checkedText = check();
    if (checkedText === undefined) {
      onStep("text");
      return;
    }
    if (step === "text") {
      onStep("goal");
      return;
    }
    if (step === "goal") {
      onStep("collection");
      return;
    }
    const passage = goal?.passages.find(({ type }) => type === chosenKind);
    if (goal === undefined || passage === undefined) {
      setProblem(t("quickAdd.chooseCollection"));
      return;
    }
    const checkedLabel = validateLabel(t, label);
    if ("problem" in checkedLabel) {
      setLabelProblem(checkedLabel.problem);
      return;
    }
    reportAsyncEventFailure(
      add(goal, passage, { text: checkedText, label: checkedLabel.label ?? undefined }),
    );
  }
  return (
    <DialogStepForm
      data-form="quick-add"
      data-more-steps={step === "collection" ? undefined : ""}
      noValidate={true}
      onSubmit={submit}
    >
      {step === "text" && (
        <TextStep text={text} problem={invalid} inputRef={inputRef} onWrite={write} />
      )}
      {step === "goal" && (
        <GoalStep goals={goals} chosen={chosenGoal} text={text.trim()} onChoose={chooseGoal} />
      )}
      {step === "collection" && goal !== undefined && (
        <CollectionStep
          goal={goal}
          chosen={chosenKind}
          onChoose={chooseKind}
          schedule={schedule}
          onSchedule={setSchedule}
          label={label}
          labelProblem={labelProblem}
          onLabel={writeLabel}
          checkedOff={checkedOff}
          onCheckedOff={changeCheckedOff}
          busy={busy}
        />
      )}
      {step === "collection" && problem !== undefined && <Alert>{problem}</Alert>}
    </DialogStepForm>
  );
}

export { QuickAddForm };
