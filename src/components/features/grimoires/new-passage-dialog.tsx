"use client";

import { useRouter } from "next/navigation";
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
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const COPY: typeof GRIMOIRE_OVERVIEW_COPY.newPassage =
  GRIMOIRE_OVERVIEW_COPY.newPassage;

// Zotero List is available to the grimoire owner.
const KINDS: readonly PassageKind[] = [
  "task",
  "tally",
  "zotero-collection",
  "essay",
];

// The dialog's two steps: the passage kind, then what that kind needs.
type Step = "kind" | "details";

// Name the passage. A new essay opens, and any other passage stays on this
// page, where a notification says that it was created. onBusy hears when the
// save starts and ends, so that the dialog stays open until then.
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
  const router = useRouter();
  const notify = useNotification();
  const [refused, setRefused] = useState<string | undefined>();
  // What is wrong with the name, which its own field shows.
  const [nameProblem, setNameProblem] = useState<string | undefined>();
  const { busy: making, request } = useRequest(COPY.failed, setRefused);
  async function save(form: FormData, field: Element | null): Promise<void> {
    form.set("grimoireId", grimoireId);
    form.set("type", kind);
    const name = String(form.get("name") ?? "").trim();
    let isNameRefused = false;
    setNameProblem(undefined);
    onBusy(true);
    await request(async (): Promise<ActionResult> => {
      const answer = await savePassageAction(form);
      const { saved, error, passageId } = answer;
      if (saved !== true) {
        isNameRefused = answer.nameProblem !== undefined;
        setNameProblem(answer.nameProblem);
        return {
          kind: "problem",
          text: answer.nameProblem ?? error ?? COPY.failed,
        };
      }
      onSaved();
      if (kind === "essay" && passageId !== undefined) {
        router.push(grimoirePath(grimoireId, passageId));
      } else {
        notify(GRIMOIRE_OVERVIEW_COPY.allPassages.made(name));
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
  const label: string =
    kind === "essay" ? ESSAY_COPY.title : PASSAGES_COPY.fields.name;
  return (
    <DialogStepForm onSubmit={make}>
      <TextField
        autoComplete="off"
        data-step-start={true}
        label={label}
        hint={`${COPY.hints(kind)} ${PASSAGES_COPY.nameHint}`}
        name="name"
        error={nameProblem}
        required={true}
      />
      {refused !== undefined && nameProblem === undefined && (
        <Alert>
          <span>{refused}</span>
        </Alert>
      )}
      <FormStatus>{making === true && COPY.creating}</FormStatus>
      <DialogStepFoot>
        <DialogCancel disabled={making}>{COPY.cancel}</DialogCancel>
        <Button busy={making} type="submit">
          {COPY.create}
        </Button>
      </DialogStepFoot>
    </DialogStepForm>
  );
}

// Choose a passage kind, then name it or set up the Zotero List.
// Reopen the Zotero setup step when Zotero sends the owner back.
function NewPassageDialog({
  grimoireId,
  zotero,
}: {
  readonly grimoireId: GrimoireId;
  // Zotero setup, for the grimoire owner.
  readonly zotero: NewPassageZotero | undefined;
}): JSX.Element {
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
  // While a step saves, neither closing the dialog nor Back is available.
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
      // Another kind leaves the Zotero setup, which would open the dialog again
      // when the page next loads.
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
          <legend className="sr-only">{COPY.kindLegend}</legend>
          {kinds.map((option) => (
            <DialogChoice
              key={option}
              group={groupId}
              value={option}
              checked={option === kind}
              icon={`list-${option}`}
              name={PASSAGES_COPY.kinds[option]}
              hint={COPY.tiles(option)}
              onChoose={setKind}
            />
          ))}
        </fieldset>
        <DialogStepFoot>
          <DialogCancel>{COPY.cancel}</DialogCancel>
          <Button type="submit">
            {COPY.next}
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
        <DialogCancel>{COPY.cancel}</DialogCancel>
      </DialogStepFoot>
    );
  }
  let title: string = COPY.title;
  let current = 0;
  let back: { label: string; run: () => void } | undefined;
  if (step === "details") {
    title = COPY.titleOf(kind);
    current = 1;
    back = { label: COPY.back, run: toKind };
  }
  return (
    <StepDialog
      title={title}
      current={current}
      label={COPY.steps}
      steps={[COPY.kind, COPY.details]}
      back={back}
      closeLabel={COPY.close}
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
          {GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage}
        </Button>
      }
    >
      <FormStatus icon="more">
        {isWaiting === true && COPY.loadingZotero}
      </FormStatus>
      {body}
    </StepDialog>
  );
}

export { NewPassageDialog };
