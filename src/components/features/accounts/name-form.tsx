"use client";

import { useTranslations } from "next-intl";
import {
  type ChangeEvent,
  type JSX,
  type KeyboardEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import { setNameAction } from "@/actions/features/accounts/settings-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import type { Translate } from "@/i18n/translate.ts";

type NameState = FormState<unknown, "invalid" | "error">;

const IDLE: NameState = { kind: "idle" };

function saveFailed(t: Translate): NameState {
  return { kind: "error", message: t("account.nameFailed") };
}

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
  const t = useTranslations();
  const [draft, setDraft] = useState(name ?? "");
  const fieldRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  async function save(previous: NameState, sent: FormData): Promise<NameState> {
    const result = await setNameAction(previous, sent);
    if (result.kind === "saved") {
      onSaved();
    } else if (result.kind === "invalid") {
      focusNext(() => fieldRef.current);
    }
    return result;
  }
  const { state, form, busy } = useFormAction(save, IDLE, () => saveFailed(t));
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
    <Stack as="form" {...form} gap={3}>
      <TextField
        error={error}
        hint={t("account.nameHint", { max: USER_NAME_MAX })}
        label={t("account.nameLabel")}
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
        <Button busy={busy} type="submit">
          {t("account.saveName")}
        </Button>
        {name !== undefined && (
          <Button disabled={busy} onClick={onCancel} variant="secondary">
            {t("account.cancel")}
          </Button>
        )}
      </div>
    </Stack>
  );
}

function NameForm({
  name,
}: {
  readonly name: string | undefined;
}): JSX.Element {
  const t = useTranslations();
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
    notify(t("account.nameSaved"));
    close();
  }
  if (editing === true || name === undefined) {
    return (
      <NameEditor
        focus={editing}
        name={name}
        onCancel={close}
        onSaved={closeSaved}
      />
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <p className="min-w-0 font-semibold wrap-anywhere">{name}</p>
      <Button onClick={open} ref={renameRef} variant="link" icon="pencil">
        {t("account.rename")}
      </Button>
    </div>
  );
}

export { NameForm };
