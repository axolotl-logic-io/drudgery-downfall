"use client";

import { unstable_rethrow } from "next/navigation";
import {
  type JSX,
  type SubmitEvent,
  startTransition,
  useCallback,
  useRef,
  useState,
  useTransition,
} from "react";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { TextAreaField, TextField } from "@/components/base/field.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import {
  GRIMOIRE_NAME_MAX,
  STARTING_CONTEXT_MAX,
} from "@/constants/features/grimoires/grimoires.ts";
import {
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { StartGrimoireProblem } from "@/domain/features/grimoires/start-grimoire.ts";

// What the user entered in the dialog.
interface Entered {
  readonly name: string;
  readonly motivation: string;
}

const FAILED: StartGrimoireProblem = {
  kind: "problem",
  text: NEW_GRIMOIRE_COPY.failed,
};
const NOTHING_ENTERED: Entered = { name: "", motivation: "" };

// Whether the action's error is Next's own answer, such as the redirect that
// opens the started grimoire, which the router has already followed.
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

function nameField(container: HTMLElement): HTMLElement | null {
  return container.querySelector("input");
}

// Starting a grimoire closes the dialog until the server opens the grimoire.
// A refusal restores the draft and shows the reason, on the field that it is
// about if there is one.
function NewGrimoire(): JSX.Element {
  const [starting, startGrimoire] = useTransition();
  const [open, setOpen] = useState(false);
  // Each refusal opens a new dialog. A refusal can come back while the
  // closed dialog is still fading out, and reopening that one would keep
  // focus where the user left it instead of on the name.
  const [refusals, setRefusals] = useState(0);
  const [entered, setEntered] = useState<Entered>(NOTHING_ENTERED);
  const [problem, setProblem] = useState<StartGrimoireProblem | undefined>();
  const submissionRef = useRef<string | undefined>(undefined);
  function changeOpen(shouldOpen: boolean): void {
    if (shouldOpen && starting) {
      return;
    }
    submissionRef.current = undefined;
    setEntered(NOTHING_ENTERED);
    setProblem(undefined);
    setOpen(shouldOpen);
  }
  const start = useCallback((event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const details = enteredIn(event.currentTarget);
    const name = GRIMOIRE_NAME.safeParse(details.name);
    if (!name.success) {
      setProblem({
        kind: "problem",
        text: GRIMOIRES_COPY.nameProblem(name.error.issues[0]?.message),
        field: "name",
      });
      nameField(event.currentTarget)?.focus();
      return;
    }
    const submissionId = submissionRef.current ?? crypto.randomUUID();
    submissionRef.current = submissionId;
    setOpen(false);
    setProblem(undefined);
    startGrimoire(async () => {
      let refusal: StartGrimoireProblem | undefined = FAILED;
      try {
        refusal = await startGrimoireAction({ ...details, submissionId });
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
  }, []);
  return (
    <FormDialog
      key={refusals}
      title={NEW_GRIMOIRE_COPY.title}
      closeLabel={NEW_GRIMOIRE_COPY.close}
      open={open}
      onOpenChange={changeOpen}
      initialFocus={nameField}
      trigger={
        <Button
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
      <Stack as="form" gap={4} noValidate={true} onSubmit={start}>
        <TextField
          autoComplete="off"
          defaultValue={entered.name}
          error={problem?.field === "name" ? problem.text : undefined}
          label={NEW_GRIMOIRE_COPY.nameLabel}
          maxLength={GRIMOIRE_NAME_MAX}
          name="name"
          required={true}
        />
        <TextAreaField
          defaultValue={entered.motivation}
          error={problem?.field === "motivation" ? problem.text : undefined}
          label={GRIMOIRES_COPY.motivationLabel}
          hint={GRIMOIRES_COPY.motivationHint}
          maxLength={STARTING_CONTEXT_MAX}
          name="motivation"
          rows={3}
        />
        {problem !== undefined && problem.field === undefined && (
          <Alert>
            <span>{problem.text}</span>
          </Alert>
        )}
        <DialogActions>
          <DialogCancel>{NEW_GRIMOIRE_COPY.cancel}</DialogCancel>
          <Button type="submit">{NEW_GRIMOIRE_COPY.start}</Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { NewGrimoire };
