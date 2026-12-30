"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { type JSX, type MouseEvent, useRef, useState } from "react";
import type { ListPassage } from "@/domain/features/passages/passage.ts";
import type {
  QuickAddGrimoire,
  QuickAddGrimoires,
  QuickAddRequest,
  SavedQuickAdd,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { StepDialog } from "@/web/base/dialog-steps.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert, Notice } from "@/web/base/form-message.tsx";
import { QuickAddForm } from "@/web/features/quick-add/quick-add-form.tsx";
import { QUICK_ADD_STEPS, type QuickAddStep } from "@/web/features/quick-add/quick-add-steps.ts";
import { answer } from "@/web/shared/answer.ts";
import { type ActionOutcome, useAction } from "@/web/shared/use-action.ts";

const GRIMOIRE_PATH = /^\/grimoires\/(?<grimoireId>[^/]+)$/u;

function chosenGrimoire(
  grimoires: readonly QuickAddGrimoire[],
  pathname: string,
): GrimoireId | undefined {
  const { grimoireId } = GRIMOIRE_PATH.exec(pathname)?.groups ?? {};
  const current = grimoires.find(({ id }) => id === grimoireId);
  return (current ?? grimoires[0])?.id;
}

function textField(popup: HTMLElement): HTMLElement | true {
  return popup.querySelector<HTMLElement>("[name=text]") ?? true;
}

type QuickAddState =
  | { readonly kind: "closed" }
  | { readonly kind: "loading" }
  | {
      readonly kind: "ready";
      readonly grimoires: readonly QuickAddGrimoire[];
      readonly grimoireId: GrimoireId | undefined;
    }
  | { readonly kind: "failed"; readonly message: string };

function QuickAdd({
  loadAction,
  saveAction,
}: {
  readonly loadAction: () => Promise<ActionResult<QuickAddGrimoires>>;
  readonly saveAction: (request: QuickAddRequest) => Promise<ActionResult<SavedQuickAdd>>;
}): JSX.Element {
  const t = useTranslations();
  const pathname = usePathname();
  const [state, setState] = useState<QuickAddState>({ kind: "closed" });
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<QuickAddStep>("task");
  const { run, busy, clearNotice } = useAction(t("quickAdd.failed"));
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
      setStep("task");
      setOpen(true);
    }
    async function load(): Promise<void> {
      const loaded = await answer(loadAction, t("quickAdd.loadFailed"), () => {
        setState({ kind: "closed" });
      });
      if (loaded.kind === "problem") {
        show({ kind: "failed", message: loaded.text });
        return;
      }
      const { grimoires } = loaded;
      show({
        kind: "ready",
        grimoires,
        grimoireId: chosenGrimoire(grimoires, pathname),
      });
    }
    setState({ kind: "loading" });
    reportAsyncEventFailure(load());
  }
  function didSave(
    request: QuickAddRequest,
    outcome: ActionOutcome<SavedQuickAdd>,
  ): Promise<boolean> {
    return run(() => saveAction(request), outcome);
  }
  function restoreFocus(): HTMLElement | true {
    return returnFocusRef.current ?? true;
  }
  function closeDialog(): void {
    setOpen(false);
  }
  function keepPassage(grimoireId: GrimoireId, passage: ListPassage): void {
    setState((current) => {
      if (current.kind !== "ready") {
        return current;
      }
      return {
        ...current,
        grimoires: current.grimoires.map((grimoire) =>
          grimoire.id === grimoireId
            ? { ...grimoire, passages: [...grimoire.passages, passage] }
            : grimoire,
        ),
      };
    });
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
  if (state.kind === "ready" && state.grimoires.length > 0) {
    let back: { label: string; run: () => void } | undefined;
    if (step === "grimoire") {
      back = {
        label: t("quickAdd.back.grimoire"),
        run: (): void => {
          setStep("task");
        },
      };
    } else if (step === "passage") {
      back = {
        label: t("quickAdd.back.passage"),
        run: (): void => {
          setStep("grimoire");
        },
      };
    }
    dialog = (
      <StepDialog
        {...frame}
        noticeBelow={true}
        label={t("quickAdd.steps")}
        steps={[t("taskWords.task"), t("passages.fields.grimoire"), t("passages.fields.passage")]}
        current={QUICK_ADD_STEPS.indexOf(step)}
        back={back}
      >
        <QuickAddForm
          grimoires={state.grimoires}
          initialGrimoireId={state.grimoireId}
          step={step}
          onStep={setStep}
          onPassageMade={keepPassage}
          onSave={didSave}
          clearNotice={clearNotice}
          busy={busy}
        />
      </StepDialog>
    );
  } else {
    dialog = (
      <FormDialog {...frame}>
        {state.kind === "failed" && <Alert>{state.message}</Alert>}
        {state.kind === "ready" && (
          <Notice>
            {t("quickAdd.noGrimoires", {
              page: t("grimoiresPage.name"),
              button: t("newGrimoire.open"),
            })}{" "}
            <Link href={GRIMOIRES_PATH} onClick={closeDialog}>
              {t("quickAdd.noGrimoiresLink", { page: t("grimoiresPage.name") })}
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
        className="w-full justify-start"
        onClick={openDialog}
        icon="plus"
      >
        {t("quickAdd.panelItem")}
      </Button>
      {dialog}
    </>
  );
}

export { QuickAdd };
