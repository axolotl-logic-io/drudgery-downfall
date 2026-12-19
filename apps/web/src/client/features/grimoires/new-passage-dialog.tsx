"use client";

import { useRouter } from "next/navigation";
import {
  type JSX,
  type ReactNode,
  type SubmitEvent,
  useCallback,
  useId,
  useState,
  useTransition,
} from "react";
import { savePassageAction } from "@/actions/passages/passage-actions.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { DialogCancel } from "@/client/shared/ui/dialog-actions.tsx";
import {
  DialogChoice,
  DialogStepFoot,
  DialogStepForm,
  StepDialog,
} from "@/client/shared/ui/dialog-steps.tsx";
import { TextField } from "@/client/shared/ui/field.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageKind } from "@/shared/domain/passages/passage.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { NewPassageZotero } from "@/shared/presentation/grimoires/new-passage-zotero.ts";
import { Alert, FormStatus } from "@/shared/presentation/ui/form-message.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

const COPY: typeof GRIMOIRE_OVERVIEW_COPY.newPassage =
  GRIMOIRE_OVERVIEW_COPY.newPassage;

// Zotero Collection is available to the grimoire owner.
const KINDS: readonly PassageKind[] = [
  "task",
  "plain",
  "quick-note",
  "tally",
  "date",
  "schedule",
  "zotero-collection",
  "essay",
];

// The dialog's two steps: the passage kind, then what that kind needs.
type Step = "kind" | "details";

// The first step: the passage kinds as tiles, then Cancel and Next.
function KindStep({
  kinds,
  kind,
  onChoose,
  onNext,
}: {
  readonly kinds: readonly PassageKind[];
  readonly kind: PassageKind;
  readonly onChoose: (kind: PassageKind) => void;
  readonly onNext: () => void;
}): JSX.Element {
  const groupId = useId();
  const next = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      onNext();
    },
    [onNext],
  );
  return (
    <DialogStepForm onSubmit={next}>
      <fieldset className="m-0 grid grid-cols-3 gap-2 border-0 p-0">
        <legend className="sr-only">{COPY.kindLegend}</legend>
        {kinds.map((option) => {
          let className = "";
          if (option === "zotero-collection") {
            className = "col-span-2 flex-row gap-2.5 px-3 text-start";
          }
          return (
            <DialogChoice
              key={option}
              className={className}
              group={groupId}
              value={option}
              checked={option === kind}
              icon={`list-${option}`}
              name={PASSAGES_COPY.kinds[option]}
              hint={COPY.tiles(option)}
              onChoose={onChoose}
            />
          );
        })}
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
}

// Name the passage.
function NamedPassageForm({
  grimoireId,
  kind,
  onMade,
}: {
  readonly grimoireId: GrimoireId;
  readonly kind: PassageKind;
  // Called with the new passage's name; an essay opens instead.
  readonly onMade: (name: string, essay: boolean) => void;
}): JSX.Element {
  const router = useRouter();
  const [making, setMaking] = useState<boolean>(false);
  const [refused, setRefused] = useState<string | undefined>();
  const make = useCallback(
    async (event: SubmitEvent<HTMLFormElement>): Promise<void> => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      form.set("questId", grimoireId);
      form.set("type", kind);
      const name = String(form.get("name") ?? "").trim();
      setRefused(undefined);
      setMaking(true);
      let result: Awaited<ReturnType<typeof savePassageAction>>;
      try {
        result = await savePassageAction({}, form);
      } catch {
        result = { error: COPY.failed };
      }
      setMaking(false);
      if (result.saved !== true) {
        setRefused(result.error);
        return;
      }
      if (kind === "essay" && result.listId !== undefined) {
        onMade(name, true);
        router.push(grimoirePath(grimoireId, result.listId));
        return;
      }
      onMade(name, false);
    },
    [onMade, grimoireId, router, kind],
  );
  let label: string = PASSAGES_COPY.fields.name;
  if (kind === "essay") {
    label = ESSAY_COPY.title;
  }
  const submitNewPassage = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      reportAsyncEventFailure(make(event));
    },
    [make],
  );
  return (
    <DialogStepForm onSubmit={submitNewPassage}>
      <TextField
        autoComplete="off"
        label={label}
        hint={COPY.hints(kind)}
        name="name"
        required={true}
      />
      {refused !== undefined && (
        <Alert>
          <span>{refused}</span>
        </Alert>
      )}
      <FormStatus>{making === true && COPY.creating}</FormStatus>
      <DialogStepFoot>
        <Button busy={making} disabled={making} type="submit">
          {COPY.create}
        </Button>
      </DialogStepFoot>
    </DialogStepForm>
  );
}

// Choose a passage kind, then name it or set up the Zotero Collection.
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
  const notify = useNotification();
  const setupShown = zotero?.setup !== undefined;
  const [open, setOpen] = useState(setupShown);
  const [kind, setKind] = useState<PassageKind>(() => {
    if (setupShown) {
      return "zotero-collection";
    }
    return "task";
  });
  const [step, setStep] = useState<Step>(() => {
    if (setupShown) {
      return "details";
    }
    return "kind";
  });
  const [loading, startLoading] = useTransition();
  const changeOpen = useCallback(
    (next: boolean): void => {
      setOpen(next);
      if (next) {
        return;
      }
      setKind("task");
      setStep("kind");
      if (zotero !== undefined && zotero.setup !== undefined) {
        router.replace(zotero.back, { scroll: false });
      }
    },
    [router, zotero],
  );
  const toDetails = useCallback((): void => {
    setStep("details");
    if (
      kind === "zotero-collection" &&
      zotero !== undefined &&
      zotero.setup === undefined
    ) {
      startLoading(() => {
        router.replace(zotero.href, { scroll: false });
      });
    }
  }, [router, kind, zotero]);
  const toKind = useCallback((): void => {
    setStep("kind");
  }, []);
  const made = useCallback(
    (name: string, essay: boolean): void => {
      setOpen(false);
      setKind("task");
      setStep("kind");
      if (!essay) {
        notify(GRIMOIRE_OVERVIEW_COPY.allPassages.made(name));
      }
    },
    [notify],
  );
  const kinds = KINDS.filter(
    (option) => option !== "zotero-collection" || zotero !== undefined,
  );
  let body: ReactNode;
  if (step === "kind") {
    body = (
      <KindStep
        kinds={kinds}
        kind={kind}
        onChoose={setKind}
        onNext={toDetails}
      />
    );
  } else if (kind !== "zotero-collection") {
    body = (
      <NamedPassageForm
        key={kind}
        grimoireId={grimoireId}
        kind={kind}
        onMade={made}
      />
    );
  } else if (zotero?.setup !== undefined && !loading) {
    body = zotero.setup;
  } else {
    body = (
      <>
        <FormStatus icon="more">{COPY.loadingZotero}</FormStatus>
        <DialogStepFoot />
      </>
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
      firstField=".zotero-collection input"
      back={back}
      closeLabel={COPY.close}
      open={open}
      onOpenChange={changeOpen}
      trigger={
        <Button variant="chip" size="sm" icon="plus" data-add={true}>
          {GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage}
        </Button>
      }
    >
      {body}
    </StepDialog>
  );
}

export { NewPassageDialog };
