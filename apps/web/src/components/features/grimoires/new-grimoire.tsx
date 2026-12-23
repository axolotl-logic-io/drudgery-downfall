"use client";

import { unstable_rethrow } from "next/navigation";
import {
  type ComponentProps,
  type JSX,
  type SubmitEvent,
  startTransition,
  useCallback,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { DialogCancel } from "@/components/base/dialog-actions.tsx";
import {
  DialogChoice,
  DialogStepFoot,
  DialogStepForm,
  StepDialog,
} from "@/components/base/dialog-steps.tsx";
import { TextAreaField, TextField } from "@/components/base/field.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Icon } from "@/components/base/icon.tsx";
import {
  GRIMOIRE_NAME_MAX_LENGTH,
  STARTING_CONTEXT_MAX_LENGTH,
} from "@/constants/features/grimoires/grimoires.ts";
import {
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import {
  DEFAULT_GRIMOIRE_TEMPLATE,
  GRIMOIRE_TEMPLATES,
} from "@/data/features/grimoires/grimoire-templates.ts";
import type { GrimoireTemplateId } from "@/domain/features/grimoires/grimoire-template.ts";
import { checkGrimoireName } from "@/util/features/grimoires/grimoire-name.ts";

// What the user entered in the dialog.
interface Entered {
  readonly name: string;
  readonly motivation: string;
}

const NOTHING_ENTERED: Entered = { name: "", motivation: "" };
const TEMPLATE_ICONS: Readonly<
  Record<GrimoireTemplateId, ComponentProps<typeof Icon>["name"]>
> = { starter: "list-task", blank: "blank-page" };
const STEPS: readonly string[] = [
  NEW_GRIMOIRE_COPY.template,
  NEW_GRIMOIRE_COPY.details,
];

function TemplateStep({
  templateId,
  onChoose,
  onNext,
}: {
  readonly templateId: GrimoireTemplateId;
  readonly onChoose: (id: GrimoireTemplateId) => void;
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
      <div
        className="grid min-w-0 grid-cols-1 gap-2.5"
        aria-label={NEW_GRIMOIRE_COPY.templateLegend}
        role="radiogroup"
      >
        {GRIMOIRE_TEMPLATES.map(({ id, passages }) => (
          <DialogChoice
            key={id}
            group={groupId}
            value={id}
            checked={id === templateId}
            name={NEW_GRIMOIRE_COPY.templates[id].name}
            hint={NEW_GRIMOIRE_COPY.templates[id].summary}
            icon={TEMPLATE_ICONS[id]}
            contents={
              passages.map((list) => list.name).join(" · ") ||
              NEW_GRIMOIRE_COPY.noPassages
            }
            onChoose={onChoose}
          />
        ))}
      </div>
      <DialogStepFoot>
        <DialogCancel>{NEW_GRIMOIRE_COPY.cancel}</DialogCancel>
        <Button type="submit">
          {NEW_GRIMOIRE_COPY.next}
          <Icon name="chevron-right" />
        </Button>
      </DialogStepFoot>
    </DialogStepForm>
  );
}

// Whether the action's error is Next's own answer, such as the redirect
// that opens the started quest, which the router has already followed.
function isAnsweredByNext(error: unknown): boolean {
  try {
    unstable_rethrow(error);
  } catch {
    return true;
  }
  return false;
}

function enteredIn(form: HTMLFormElement): Entered {
  const data = new FormData(form);
  return {
    name: String(data.get("name") ?? ""),
    motivation: String(data.get("motivation") ?? ""),
  };
}

function NewGrimoireForm({
  entered,
  problem,
  onBack,
  onStart,
}: {
  readonly entered: Entered;
  readonly problem: string | undefined;
  readonly onBack: (entered: Entered) => void;
  readonly onStart: (entered: Entered) => void;
}): JSX.Element {
  const formRef = useRef<HTMLFormElement>(null);
  const back = useCallback((): void => {
    if (formRef.current !== null) {
      onBack(enteredIn(formRef.current));
    }
  }, [onBack]);
  const start = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      onStart(enteredIn(event.currentTarget));
    },
    [onStart],
  );
  return (
    <DialogStepForm ref={formRef} noValidate={true} onSubmit={start}>
      <TextField
        autoComplete="off"
        defaultValue={entered.name}
        label={NEW_GRIMOIRE_COPY.nameLabel}
        maxLength={GRIMOIRE_NAME_MAX_LENGTH}
        name="name"
        required={true}
      />
      <TextAreaField
        defaultValue={entered.motivation}
        label={GRIMOIRES_COPY.motivationLabel}
        hint={GRIMOIRES_COPY.motivationHint}
        maxLength={STARTING_CONTEXT_MAX_LENGTH}
        name="motivation"
        rows={3}
      />
      {problem !== undefined && (
        <Alert>
          <span>{problem}</span>
        </Alert>
      )}
      <DialogStepFoot backLabel={NEW_GRIMOIRE_COPY.back} onBack={back}>
        <Button type="submit">{NEW_GRIMOIRE_COPY.start}</Button>
      </DialogStepFoot>
    </DialogStepForm>
  );
}

// Starting a quest closes the dialog until the server opens the quest.
// A refusal restores the draft and shows the reason.
function NewGrimoire({
  disabled = false,
}: {
  readonly disabled?: boolean;
}): JSX.Element {
  const [starting, startGrimoire] = useTransition();
  const [open, setOpen] = useState(false);
  // Each refusal opens a new dialog. A refusal can come back while the
  // closed dialog is still fading out, and reopening that one would keep
  // focus where the user left it instead of on the dialog's first control.
  const [refusals, setRefusals] = useState(0);
  const [templateId, setTemplateId] = useState<GrimoireTemplateId>(
    DEFAULT_GRIMOIRE_TEMPLATE.id,
  );
  const [detailsShown, setDetailsShown] = useState<boolean>(false);
  const [entered, setEntered] = useState<Entered>(NOTHING_ENTERED);
  const [problem, setProblem] = useState<string | undefined>();
  const submissionRef = useRef<string | undefined>(undefined);
  const changeOpen = useCallback(
    (shouldOpen: boolean): void => {
      if (shouldOpen && starting) {
        return;
      }
      submissionRef.current = undefined;
      setTemplateId(DEFAULT_GRIMOIRE_TEMPLATE.id);
      setDetailsShown(false);
      setEntered(NOTHING_ENTERED);
      setProblem(undefined);
      setOpen(shouldOpen);
    },
    [starting],
  );
  const toDetails = useCallback((): void => {
    setDetailsShown(true);
  }, []);
  const back = useCallback((draft: Entered): void => {
    setEntered(draft);
    setDetailsShown(false);
  }, []);
  const start = useCallback(
    (details: Entered): void => {
      const checked = checkGrimoireName(details.name);
      if (checked.kind !== "named") {
        setProblem(
          GRIMOIRES_COPY.nameProblem(checked.kind, GRIMOIRE_NAME_MAX_LENGTH),
        );
        return;
      }
      const submissionId = submissionRef.current ?? crypto.randomUUID();
      submissionRef.current = submissionId;
      setOpen(false);
      setProblem(undefined);
      startGrimoire(async () => {
        let refusal: string | undefined = NEW_GRIMOIRE_COPY.failed;
        try {
          refusal = await startGrimoireAction({
            ...details,
            submissionId,
            templateId,
          });
        } catch (error) {
          if (isAnsweredByNext(error)) {
            refusal = undefined;
          }
        }
        if (refusal === undefined) {
          return;
        }
        const why = refusal;
        startTransition(() => {
          setEntered(details);
          setProblem(why);
          setRefusals((count) => count + 1);
          setOpen(true);
        });
      });
    },
    [templateId],
  );
  let title: string = NEW_GRIMOIRE_COPY.title;
  let current = 0;
  let step = (
    <TemplateStep
      templateId={templateId}
      onChoose={setTemplateId}
      onNext={toDetails}
    />
  );
  if (detailsShown) {
    title = NEW_GRIMOIRE_COPY.detailsTitle(
      NEW_GRIMOIRE_COPY.templates[templateId].name,
    );
    current = 1;
    step = (
      <NewGrimoireForm
        entered={entered}
        problem={problem}
        onBack={back}
        onStart={start}
      />
    );
  }
  return (
    <StepDialog
      key={refusals}
      title={title}
      closeLabel={NEW_GRIMOIRE_COPY.close}
      open={open}
      onOpenChange={changeOpen}
      focusFirstStep={true}
      current={current}
      label={NEW_GRIMOIRE_COPY.steps}
      steps={STEPS}
      trigger={
        <Button
          disabled={disabled}
          busy={starting}
          aria-disabled={starting}
          className="shrink-0"
          size="sm"
          variant="secondary"
          icon="plus"
        >
          {NEW_GRIMOIRE_COPY.open}
        </Button>
      }
    >
      {step}
    </StepDialog>
  );
}

export { NewGrimoire };
