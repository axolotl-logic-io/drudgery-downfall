"use client";

import {
  type ChangeEvent,
  type JSX,
  type KeyboardEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import { setNameAction } from "@/actions/features/accounts/profile-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

type NameState = FormState<unknown, "invalid" | "error">;

const IDLE: NameState = { kind: "idle" };

// The form that changes the user's name. The user's text stays in the field
// whatever the action answers, so a refused name can be fixed; a saved name
// calls onSaved. Cancel and Escape, once there is a name to go back to, drop
// the draft. When it opens at the user's request, focus moves to the field.
function NameEditor({
  name,
  focus,
  onSaved,
  onCancel,
}: {
  readonly name: string | undefined;
  readonly focus: boolean;
  readonly onSaved: () => void;
  readonly onCancel: () => void;
}): JSX.Element {
  const [draft, setDraft] = useState(name ?? "");
  const fieldRef = useRef<HTMLInputElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const focusNext = useNextFocus();
  // Save is disabled while it runs, which drops its focus. A refused name
  // takes focus, so its error, which describes the field, is read; after a
  // failure Save takes it back.
  async function save(previous: NameState, sent: FormData): Promise<NameState> {
    const result = await setNameAction(previous, sent);
    if (result.kind === "saved") {
      onSaved();
    } else {
      focusNext(() =>
        result.kind === "invalid" ? fieldRef.current : saveRef.current,
      );
    }
    return result;
  }
  function saveFailed(): NameState {
    focusNext(() => saveRef.current);
    return { kind: "error", message: ACCOUNT_COPY.nameFailed };
  }
  const { state, form, busy } = useFormAction(save, IDLE, saveFailed);
  function updateDraft(event: ChangeEvent<HTMLInputElement>): void {
    setDraft(event.target.value);
  }
  function cancelOnEscape(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Escape" && name !== undefined && !busy) {
      event.preventDefault();
      onCancel();
    }
  }
  const focusField = useCallback(
    (field: HTMLInputElement | null): void => {
      fieldRef.current = field;
      if (focus) {
        field?.focus();
      }
    },
    [focus],
  );
  const error: string | undefined =
    state.kind === "invalid" ? state.message : undefined;
  return (
    <form {...form} className="flex w-full flex-col gap-3 text-start">
      <TextField
        error={error}
        hint={ACCOUNT_COPY.nameHint}
        label={ACCOUNT_COPY.nameLabel}
        maxLength={USER_NAME_MAX}
        name="name"
        onChange={updateDraft}
        onKeyDown={cancelOnEscape}
        ref={focusField}
        required={true}
        type="text"
        value={draft}
      />
      {state.kind === "error" && <Alert>{state.message}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button busy={busy} ref={saveRef} type="submit">
          {ACCOUNT_COPY.saveName}
        </Button>
        {name !== undefined && (
          <Button disabled={busy} onClick={onCancel} variant="secondary">
            {ACCOUNT_COPY.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}

// The user's name as Profile's heading, with Rename opening the form that
// changes the name other members see. A user with no saved
// name sees the form open. When the form closes, focus goes back to Rename,
// and a saved name says so.
function NameForm({
  name,
}: {
  readonly name: string | undefined;
}): JSX.Element {
  const [editing, setEditing] = useState<boolean>(false);
  const notify = useNotification();
  const renameRef = useRef<HTMLButtonElement>(null);
  const focusNext = useNextFocus(!editing);
  const open = useCallback((): void => {
    notify(undefined);
    setEditing(true);
  }, [notify]);
  function close(): void {
    focusNext(() => renameRef.current);
    setEditing(false);
  }
  function closeSaved(): void {
    notify(ACCOUNT_COPY.nameSaved);
    close();
  }
  let shown: JSX.Element;
  if (editing === true || name === undefined) {
    shown = (
      <NameEditor
        focus={editing}
        name={name}
        onCancel={close}
        onSaved={closeSaved}
      />
    );
  } else {
    shown = (
      <div className="flex flex-wrap items-center justify-center gap-x-3 sm:justify-start">
        <Heading size="page">{name}</Heading>
        <Button onClick={open} ref={renameRef} variant="link" icon="pencil">
          {ACCOUNT_COPY.rename}
        </Button>
      </div>
    );
  }
  return (
    <Stack align="center" className="w-full sm:items-start" gap={2}>
      {shown}
    </Stack>
  );
}

export { NameForm };
