"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  type JSX,
  type ReactNode,
  type SubmitEvent,
  useId,
  useState,
  useTransition,
} from "react";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { DialogCancel } from "@/components/base/dialog-actions.tsx";
import {
  DialogChoice,
  DialogStepFoot,
  DialogStepForm,
  StepDialog,
} from "@/components/base/dialog-steps.tsx";
import { TextField } from "@/components/base/field.tsx";
import { Alert, FormStatus } from "@/components/base/form-message.tsx";
import { Icon } from "@/components/base/icon.tsx";
import type { NewPassageZotero } from "@/components/features/grimoires/new-passage-zotero.ts";
import { ZoteroSetupBusy } from "@/components/features/zotero/zotero-setup-busy.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const KINDS: readonly PassageKind[] = [
  "task",
  "tally",
  "zotero-collection",
  "essay",
];

type Step = "kind" | "details";

function NamedPassageForm({
  grimoireId,
  kind,
  onSaved,
  onBusy,
}: {
  readonly grimoireId: GrimoireId;
  readonly kind: PassageKind;
  readonly onSaved: () => void;
  readonly onBusy: (busy: boolean) => void;
}): JSX.Element {
  const t = useTranslations();
  const router = useRouter();
  const notify = useNotification();
  const [refused, setRefused] = useState<string | undefined>();
  const [nameProblem, setNameProblem] = useState<string | undefined>();
  const { busy: making, request } = useRequest(
    t("grimoireOverview.newPassage.failed"),
    setRefused,
  );
  async function save(form: FormData, field: Element | null): Promise<void> {
    form.set("grimoireId", grimoireId);
    form.set("type", kind);
    const name = String(form.get("name") ?? "").trim();
    let isNameRefused = false;
    setNameProblem(undefined);
    onBusy(true);
    await request(async (): Promise<ActionResult> => {
      const answer = await savePassageAction(form);
      if (answer.kind === "name-problem") {
        isNameRefused = true;
        setNameProblem(answer.nameProblem);
        return { kind: "problem", text: answer.nameProblem };
      }
      if (answer.kind === "problem") {
        return { kind: "problem", text: answer.error };
      }
      onSaved();
      if (answer.passageId === undefined) {
        notify(t("grimoireOverview.allPassages.made", { passage: name }));
      } else {
        router.push(grimoirePath(grimoireId, answer.passageId));
      }
      return { kind: "saved" };
    }).finally(() => {
      onBusy(false);
    });
    if (isNameRefused && field instanceof HTMLElement) {
      field.focus();
    }
  }
  function make(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const { currentTarget } = event;
    reportAsyncEventFailure(
      save(new FormData(currentTarget), currentTarget.querySelector("input")),
    );
  }
  const kindHint = t(`grimoireOverview.newPassage.hints.${kind}`);
  const label: string =
    kind === "essay" ? t("essay.title") : t("passages.fields.name");
  return (
    <DialogStepForm onSubmit={make}>
      <TextField
        autoComplete="off"
        data-step-start={true}
        label={label}
        hint={`${kindHint} ${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })}`}
        name="name"
        error={nameProblem}
        required={true}
      />
      {refused !== undefined && nameProblem === undefined && (
        <Alert>
          <span>{refused}</span>
        </Alert>
      )}
      <FormStatus>
        {making === true && t("grimoireOverview.newPassage.creating")}
      </FormStatus>
      <DialogStepFoot>
        <DialogCancel disabled={making}>
          {t("grimoireOverview.newPassage.cancel")}
        </DialogCancel>
        <Button busy={making} type="submit">
          {t("grimoireOverview.newPassage.create")}
        </Button>
      </DialogStepFoot>
    </DialogStepForm>
  );
}

function NewPassageDialog({
  grimoireId,
  zotero,
}: {
  readonly grimoireId: GrimoireId;
  readonly zotero: NewPassageZotero | undefined;
}): JSX.Element {
  const t = useTranslations();
  const router = useRouter();
  const groupId = useId();
  const hasZoteroSetup = zotero?.setup !== undefined;
  const [open, setOpen] = useState(hasZoteroSetup);
  const [kind, setKind] = useState<PassageKind>(() => {
    if (hasZoteroSetup) {
      return "zotero-collection";
    }
    return "task";
  });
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
    setKind("task");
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
    setKind("task");
    setStep("kind");
  }
  const kinds = KINDS.filter(
    (option) => option !== "zotero-collection" || zotero !== undefined,
  );
  let body: ReactNode;
  let isWaiting = false;
  if (step === "kind") {
    body = (
      <DialogStepForm onSubmit={toDetails}>
        <fieldset className="m-0 grid grid-cols-2 gap-2 border-0 p-0">
          <legend className="sr-only">
            {t("grimoireOverview.newPassage.kindLegend")}
          </legend>
          {kinds.map((option) => (
            <DialogChoice
              key={option}
              group={groupId}
              value={option}
              checked={option === kind}
              icon={`list-${option}`}
              name={t(`passages.kinds.${option}`)}
              hint={t(`grimoireOverview.newPassage.tiles.${option}`)}
              onChoose={setKind}
            />
          ))}
        </fieldset>
        <DialogStepFoot>
          <DialogCancel>{t("grimoireOverview.newPassage.cancel")}</DialogCancel>
          <Button type="submit">
            {t("grimoireOverview.newPassage.next")}
            <Icon name="chevron-right" />
          </Button>
        </DialogStepFoot>
      </DialogStepForm>
    );
  } else if (kind !== "zotero-collection") {
    body = (
      <NamedPassageForm
        key={kind}
        grimoireId={grimoireId}
        kind={kind}
        onSaved={closeWhenMade}
        onBusy={setSaving}
      />
    );
  } else if (zotero?.setup !== undefined && !loading) {
    body = <ZoteroSetupBusy value={setSaving}>{zotero.setup}</ZoteroSetupBusy>;
  } else {
    isWaiting = true;
    body = (
      <DialogStepFoot>
        <DialogCancel>{t("grimoireOverview.newPassage.cancel")}</DialogCancel>
      </DialogStepFoot>
    );
  }
  let title: string = t("grimoireOverview.newPassage.title");
  let current = 0;
  let back: { label: string; run: () => void } | undefined;
  if (step === "details") {
    title = t("grimoireOverview.newPassage.titleOf", {
      kind: t(`passages.kinds.${kind}`),
    });
    current = 1;
    back = { label: t("grimoireOverview.newPassage.back"), run: toKind };
  }
  return (
    <StepDialog
      title={title}
      current={current}
      label={t("grimoireOverview.newPassage.steps")}
      steps={[
        t("passages.fields.kind"),
        t("grimoireOverview.newPassage.details"),
      ]}
      back={back}
      closeLabel={t("grimoireOverview.newPassage.close")}
      closeDisabled={saving}
      open={open}
      onOpenChange={changeOpen}
      trigger={
        <Button
          variant="chip"
          size="sm"
          icon="plus"
          data-add={true}
          data-new-passage=""
        >
          {t("grimoireOverview.allPassages.newPassage")}
        </Button>
      }
    >
      <FormStatus icon="more">
        {isWaiting === true && t("grimoireOverview.newPassage.loadingZotero")}
      </FormStatus>
      {body}
    </StepDialog>
  );
}

export { NewPassageDialog };
