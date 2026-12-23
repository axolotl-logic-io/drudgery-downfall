"use client";

import {
  type ChangeEvent,
  type JSX,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { setNameAction } from "@/actions/features/accounts/profile.ts";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { USER_NAME_MAX_LENGTH } from "@/constants/features/accounts/accounts.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { SetNameState } from "@/domain/features/accounts/set-name-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

const IDLE: SetNameState = { kind: "idle" };

function saveFailed(): SetNameState {
  return { kind: "invalid", message: PASSAGES_COPY.saveFailed };
}

// The form that changes the user's name. The user's text stays in the field
// whatever the action answers, so a refused name can be fixed; a saved name
// calls onSaved. Cancel, offered once there is a name to go back to, drops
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
  const save = useCallback(
    async (previous: SetNameState, sent: FormData): Promise<SetNameState> => {
      const result = await setNameAction(previous, sent);
      if (result.kind === "saved") {
        onSaved();
      }
      return result;
    },
    [onSaved],
  );
  const { state, form, pending } = useFormAction(save, IDLE, saveFailed);
  const updateDraft = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setDraft(event.target.value);
    },
    [],
  );
  const focusField = useCallback(
    (field: HTMLInputElement | null): void => {
      if (focus) {
        field?.focus();
      }
    },
    [focus],
  );
  let error: string | undefined;
  if (state.kind === "invalid") {
    error = state.message;
  }
  return (
    <form {...form} className="flex w-full flex-col gap-3 text-start">
      <TextField
        error={error}
        hint={ACCOUNT_COPY.nameHint}
        label={ACCOUNT_COPY.nameLabel}
        maxLength={USER_NAME_MAX_LENGTH}
        name="name"
        onChange={updateDraft}
        ref={focusField}
        required={true}
        type="text"
        value={draft}
      />
      <div className="flex flex-wrap gap-2">
        <Button busy={pending} disabled={pending} type="submit">
          {ACCOUNT_COPY.saveName}
        </Button>
        {name !== undefined && (
          <Button onClick={onCancel} variant="secondary">
            {ACCOUNT_COPY.cancelRename}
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
export function NameForm({
  name,
}: {
  readonly name: string | undefined;
}): JSX.Element {
  const [editing, setEditing] = useState(false);
  const notify = useNotification();
  const renameRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef(false);
  useEffect(() => {
    if (editing === false && restoreFocusRef.current === true) {
      renameRef.current?.focus();
      restoreFocusRef.current = false;
    }
  }, [editing]);
  const open = useCallback((): void => {
    notify(undefined);
    setEditing(true);
  }, [notify]);
  const close = useCallback((): void => {
    restoreFocusRef.current = true;
    setEditing(false);
  }, []);
  const closeSaved = useCallback((): void => {
    notify(ACCOUNT_COPY.nameSaved);
    close();
  }, [close, notify]);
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
        <h2 className="min-w-0 text-3xl font-bold wrap-anywhere">{name}</h2>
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
