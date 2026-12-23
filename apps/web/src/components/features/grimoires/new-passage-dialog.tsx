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
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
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
            onChoose={onChoose}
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
}

// Name the passage. A new essay opens, and any other passage stays on this
// page, where a notification says that it was made.
function NamedPassageForm({
  grimoireId,
  kind,
  onMade,
}: {
  readonly grimoireId: GrimoireId;
  readonly kind: PassageKind;
  readonly onMade: () => void;
}): JSX.Element {
  const router = useRouter();
  const notify = useNotification();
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
      onMade();
      if (kind === "essay" && result.listId !== undefined) {
        router.push(grimoirePath(grimoireId, result.listId));
        return;
      }
      notify(GRIMOIRE_OVERVIEW_COPY.allPassages.made(name));
    },
    [onMade, grimoireId, router, kind, notify],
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
  const changeOpen = useCallback(
    (shouldOpen: boolean): void => {
      setOpen(shouldOpen);
      if (shouldOpen) {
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
  const closeWhenMade = useCallback((): void => {
    setOpen(false);
    setKind("task");
    setStep("kind");
  }, []);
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
        onMade={closeWhenMade}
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
