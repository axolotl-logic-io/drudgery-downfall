"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, type SubmitEvent, useId, useState, useTransition } from "react";
import { saveEssayAction } from "@/actions/features/essays/essay-settings-actions.ts";
import type { PassageKind, SavedPassage } from "@/domain/features/passages/passage.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { FIRST_DAYS } from "@/shared/constants/schedules.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogCancel } from "@/web/base/dialog-actions.tsx";
import {
  DialogChoice,
  DialogStepFoot,
  DialogStepForm,
  StepDialog,
} from "@/web/base/dialog-steps.tsx";
import { TextField } from "@/web/base/field.tsx";
import { Alert, FormStatus } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import type { NewPassageZotero } from "@/web/features/goals/new-passage-zotero.ts";
import { DaysField } from "@/web/features/schedules/days-field.tsx";
import { ZoteroSetupBusy } from "@/web/features/zotero/zotero-setup-busy.ts";
import { useAction } from "@/web/shared/use-action.ts";

/** A goal always has its other collections. */
type NewPassageKind = Extract<PassageKind, "essay" | "zotero-collection">;

const KINDS: readonly NewPassageKind[] = ["essay", "zotero-collection"];

type Step = "kind" | "details";

function NewEssayForm({
  goalId,
  onSaved,
  onBusy,
}: {
  readonly goalId: GoalId;
  readonly onSaved: () => void;
  readonly onBusy: (busy: boolean) => void;
}): JSX.Element {
  const t = useTranslations();
  const router = useRouter();
  const [problem, setProblem] = useState<ShownProblem | undefined>();
  const { busy: making, run } = useAction(t("goalOverview.newPassage.failed"), {
    onProblem: setProblem,
  });
  const isNameRefused = problem?.field === "name";
  async function save(form: FormData, field: HTMLInputElement | null): Promise<void> {
    form.set("goalId", goalId);
    const name = String(form.get("name") ?? "").trim();
    onBusy(true);
    await run(() => saveEssayAction(form), {
      onSaved: ({ passageId }: SavedPassage): void => {
        onSaved();
        if (passageId !== undefined) {
          router.push(goalPath(goalId, passageId));
        }
      },
      onProblem: (refusal: ShownProblem): void => {
        setProblem(refusal);
        if (refusal.field === "name") {
          field?.focus();
        }
      },
      notice: ({ passageId }: SavedPassage): string | undefined =>
        passageId === undefined ? t("goalOverview.allPassages.made", { passage: name }) : undefined,
    });
    onBusy(false);
  }
  function make(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const { currentTarget } = event;
    reportAsyncEventFailure(
      save(new FormData(currentTarget), currentTarget.querySelector("input")),
    );
  }
  return (
    <DialogStepForm onSubmit={make}>
      <TextField
        autoComplete="off"
        data-step-start={true}
        label={t("essay.title")}
        hint={`${t("goalOverview.newPassage.hints.essay")} ${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })}`}
        name="name"
        error={isNameRefused ? problem.text : undefined}
        required={true}
      />
      <DaysField kind="essay" days={FIRST_DAYS.essay} />
      {problem !== undefined && !isNameRefused && (
        <Alert>
          <span>{problem.text}</span>
        </Alert>
      )}
      <FormStatus>{making === true && t("goalOverview.newPassage.creating")}</FormStatus>
      <DialogStepFoot>
        <DialogCancel disabled={making}>{t("goalOverview.newPassage.cancel")}</DialogCancel>
        <Button busy={making} type="submit">
          {t("goalOverview.newPassage.create")}
        </Button>
      </DialogStepFoot>
    </DialogStepForm>
  );
}

function NewPassageDialog({
  goalId,
  zotero,
}: {
  readonly goalId: GoalId;
  readonly zotero: NewPassageZotero | undefined;
}): JSX.Element {
  const t = useTranslations();
  const router = useRouter();
  const groupId = useId();
  const hasZoteroSetup = zotero?.setup !== undefined;
  const [open, setOpen] = useState(hasZoteroSetup);
  const [kind, setKind] = useState<NewPassageKind>(hasZoteroSetup ? "zotero-collection" : "essay");
  const [step, setStep] = useState<Step>(() => {
    if (hasZoteroSetup) {
      return "details";
    }
    return "kind";
  });
  const [loading, startLoading] = useTransition();
  const [saving, setSaving] = useState(false);
  function changeOpen(shouldOpen: boolean): void {
    setOpen(shouldOpen);
    if (shouldOpen) {
      return;
    }
    setKind("essay");
    setStep("kind");
    if (zotero !== undefined && zotero.setup !== undefined) {
      router.replace(zotero.back, { scroll: false });
    }
  }
  function toDetails(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    setStep("details");
    if (zotero === undefined) {
      return;
    }
    if (kind !== "zotero-collection") {
      if (zotero.setup !== undefined) {
        router.replace(zotero.back, { scroll: false });
      }
    } else if (zotero.setup === undefined) {
      startLoading(() => {
        router.replace(zotero.href, { scroll: false });
      });
    }
  }
  function toKind(): void {
    setStep("kind");
  }
  function closeWhenMade(): void {
    setOpen(false);
    setKind("essay");
    setStep("kind");
  }
  const kinds = KINDS.filter((option) => option !== "zotero-collection" || zotero !== undefined);
  let body: ReactNode;
  let isWaiting = false;
  if (step === "kind") {
    body = (
      <DialogStepForm onSubmit={toDetails}>
        <fieldset className="m-0 grid grid-cols-2 gap-2 border-0 p-0">
          <legend className="sr-only">{t("goalOverview.newPassage.kindLegend")}</legend>
          {kinds.map((option) => (
            <DialogChoice
              key={option}
              group={groupId}
              value={option}
              checked={option === kind}
              icon={`list-${option}`}
              name={t(`passages.kinds.${option}`)}
              hint={t(`goalOverview.newPassage.tiles.${option}`)}
              onChoose={setKind}
            />
          ))}
        </fieldset>
        <DialogStepFoot>
          <DialogCancel>{t("goalOverview.newPassage.cancel")}</DialogCancel>
          <Button type="submit">
            {t("goalOverview.newPassage.next")}
            <Icon name="chevron-right" />
          </Button>
        </DialogStepFoot>
      </DialogStepForm>
    );
  } else if (kind !== "zotero-collection") {
    body = <NewEssayForm goalId={goalId} onSaved={closeWhenMade} onBusy={setSaving} />;
  } else if (zotero?.setup !== undefined && !loading) {
    body = <ZoteroSetupBusy value={setSaving}>{zotero.setup}</ZoteroSetupBusy>;
  } else {
    isWaiting = true;
    body = (
      <DialogStepFoot>
        <DialogCancel>{t("goalOverview.newPassage.cancel")}</DialogCancel>
      </DialogStepFoot>
    );
  }
  let title: string = t("goalOverview.newPassage.title");
  let current = 0;
  let back: { label: string; run: () => void } | undefined;
  if (step === "details") {
    title = t("goalOverview.newPassage.titleOf", {
      kind: t(`passages.kinds.${kind}`),
    });
    current = 1;
    back = { label: t("goalOverview.newPassage.back"), run: toKind };
  }
  return (
    <StepDialog
      title={title}
      current={current}
      label={t("goalOverview.newPassage.steps")}
      steps={[t("goalOverview.newPassage.kindLegend"), t("goalOverview.newPassage.details")]}
      back={back}
      closeLabel={t("goalOverview.newPassage.close")}
      closeDisabled={saving}
      open={open}
      onOpenChange={changeOpen}
      trigger={
        <Button variant="chip" size="sm" icon="plus" data-add={true} data-new-passage="">
          {t("goalOverview.allPassages.newPassage")}
        </Button>
      }
    >
      <FormStatus icon="more">
        {isWaiting === true && t("goalOverview.newPassage.loadingZotero")}
      </FormStatus>
      {body}
    </StepDialog>
  );
}

export { NewPassageDialog };
