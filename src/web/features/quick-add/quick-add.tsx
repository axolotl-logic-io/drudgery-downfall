"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { type JSX, type MouseEvent, useRef, useState } from "react";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import type {
  QuickAddGoal,
  QuickAddGoals,
  QuickAddRequest,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import type { TextVariant } from "@/web/base/button-appearance.ts";
import { StepDialog } from "@/web/base/dialog-steps.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Notice } from "@/web/base/form-message.tsx";
import { QuickAddForm } from "@/web/features/quick-add/quick-add-form.tsx";
import { QUICK_ADD_STEPS, type QuickAddStep } from "@/web/features/quick-add/quick-add-steps.ts";
import { answer } from "@/web/shared/answer.ts";
import { type ActionOutcome, useAction } from "@/web/shared/use-action.ts";
import { useActionStart, useNotification } from "@/web/shared/use-notification.ts";

const GOAL_PATH = /^\/goals\/(?<goalId>[^/]+)(?:\/[^/]+)?$/u;

function chosenGoal(goals: readonly QuickAddGoal[], pathname: string): GoalId | undefined {
  const { goalId } = GOAL_PATH.exec(pathname)?.groups ?? {};
  const current = goals.find(({ id }) => id === goalId);
  return (current ?? goals[0])?.id;
}

function textField(popup: HTMLElement): HTMLElement | true {
  return popup.querySelector<HTMLElement>("[name=text]") ?? true;
}

type QuickAddState =
  | { readonly kind: "closed" }
  | { readonly kind: "loading" }
  | {
      readonly kind: "ready";
      readonly goals: readonly QuickAddGoal[];
      readonly goalId: GoalId | undefined;
    };

function QuickAdd({
  loadAction,
  saveAction,
  label,
  className = "w-full justify-start",
  variant = "primary",
}: {
  readonly loadAction: () => Promise<ActionResult<QuickAddGoals>>;
  readonly saveAction: (request: QuickAddRequest) => Promise<ActionResult<SavedPassageChange>>;
  /** What its button says. Without it, the button is an item of the site panel. */
  readonly label?: string;
  readonly className?: string;
  readonly variant?: TextVariant;
}): JSX.Element {
  const t = useTranslations();
  const pathname = usePathname();
  const [state, setState] = useState<QuickAddState>({ kind: "closed" });
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<QuickAddStep>("text");
  const { run, busy, clearNotice } = useAction(t("quickAdd.failed"));
  const notify = useNotification();
  const startAction = useActionStart();
  const returnFocusRef = useRef<HTMLElement | null>(null);

  function openDialog(event: MouseEvent<HTMLButtonElement>): void {
    const item = event.currentTarget;
    const drawer = item.closest("dialog");
    function show(result: QuickAddState): void {
      if (drawer !== null && !drawer.open) {
        setState({ kind: "closed" });
        return;
      }
      returnFocusRef.current = item;
      if (drawer?.matches(":modal") === true) {
        drawer.close();
        returnFocusRef.current = document.querySelector(
          `button[aria-controls="${CSS.escape(drawer.id)}"][data-opened]`,
        );
      }
      setState(result);
      setStep("text");
      setOpen(true);
    }
    async function load(): Promise<void> {
      const loaded = await answer(loadAction, t("quickAdd.loadFailed"), () => {
        setState({ kind: "closed" });
      });
      if (loaded.kind === "problem") {
        setState({ kind: "closed" });
        notify(loaded.text, { error: true });
        return;
      }
      const { goals } = loaded;
      show({
        kind: "ready",
        goals,
        goalId: chosenGoal(goals, pathname),
      });
    }
    startAction();
    setState({ kind: "loading" });
    reportAsyncEventFailure(load());
  }
  function didSave(
    request: QuickAddRequest,
    outcome: ActionOutcome<SavedPassageChange>,
  ): Promise<boolean> {
    return run(() => saveAction(request), outcome);
  }
  function restoreFocus(): HTMLElement | true {
    return returnFocusRef.current ?? true;
  }
  function closeDialog(): void {
    setOpen(false);
  }
  const frame = {
    title: t("quickAdd.heading"),
    closeLabel: t("quickAdd.close"),
    closeDisabled: busy,
    open,
    onOpenChange: closeDialog,
    initialFocus: textField,
    finalFocus: restoreFocus,
  };
  let dialog: JSX.Element;
  if (state.kind === "ready" && state.goals.length > 0) {
    let back: { label: string; run: () => void } | undefined;
    if (step === "goal") {
      back = {
        label: t("quickAdd.back.goal"),
        run: (): void => {
          setStep("text");
        },
      };
    } else if (step === "collection") {
      back = {
        label: t("quickAdd.back.collection"),
        run: (): void => {
          setStep("goal");
        },
      };
    }
    dialog = (
      <StepDialog
        {...frame}
        label={t("quickAdd.steps")}
        steps={[t("quickAdd.text"), t("passages.fields.goal"), t("passages.fields.collection")]}
        current={QUICK_ADD_STEPS.indexOf(step)}
        back={back}
      >
        <QuickAddForm
          goals={state.goals}
          initialGoalId={state.goalId}
          step={step}
          onStep={setStep}
          onSave={didSave}
          clearNotice={clearNotice}
          busy={busy}
        />
      </StepDialog>
    );
  } else {
    dialog = (
      <FormDialog {...frame}>
        {state.kind === "ready" && (
          <Notice>
            {t("quickAdd.noGoals", {
              page: t("goalsPage.name"),
              button: t("newGoal.open"),
            })}{" "}
            <Link href={NEW_GOAL_PATH} onClick={closeDialog}>
              {t("quickAdd.noGoalsLink", { page: t("goalsPage.name") })}
            </Link>
          </Notice>
        )}
      </FormDialog>
    );
  }

  return (
    <>
      <Button
        busy={state.kind === "loading"}
        className={className}
        variant={variant}
        onClick={openDialog}
        icon="plus"
      >
        {label ?? t("quickAdd.panelItem")}
      </Button>
      {dialog}
    </>
  );
}

export { QuickAdd };
