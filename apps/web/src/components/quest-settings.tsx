"use client";

import { Dialog } from "radix-ui";
import {
  type ChangeEvent,
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  useActionState,
  useCallback,
  useRef,
  useState,
} from "react";
import { changeQuestStatusAction } from "@/app/(workspace)/quests/actions.ts";
import { Button, SettingsButton } from "@/components/ui/button.tsx";
import { DialogShade, DialogSurface } from "@/components/ui/dialog-surface.tsx";
import { TextField } from "@/components/ui/field.tsx";
import { Alert, FormStatus } from "@/components/ui/form-message.tsx";
import { Heading } from "@/components/ui/typography.tsx";
import { withUpdateFeedback } from "@/errors/action-error.ts";
import type { QuestId } from "@/ids.ts";
import { QUEST_NAME_MAX_LENGTH } from "@/quests/quest-name.ts";
import { renameQuestAction } from "@/quests/rename-quest-action.ts";
import type { Quest, QuestStatus } from "@/quests/store.ts";
import { QUEST_STATUS_COPY } from "@/ui/copy/quest-status.ts";
import { QUEST_COPY } from "@/ui/copy/quests.ts";
import type { RenameState } from "@/ui/rename-state.ts";

const IDLE: RenameState = { kind: "idle" };
const STATUS_CONTROL = {
  active: { label: QUEST_STATUS_COPY.restore, variant: "secondary" },
  deleted: { label: QUEST_STATUS_COPY.delete, variant: "quiet-danger" },
} as const;

function preventDismiss(event: Event): void {
  event.preventDefault();
}

function NameEditor({
  questId,
  name,
  onClose,
}: {
  readonly questId: QuestId;
  readonly name: string;
  readonly onClose: (saved?: boolean) => void;
}): JSX.Element {
  const [draft, setDraft] = useState(name);
  const updateDraft = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setDraft(event.target.value);
    },
    [],
  );
  const save = useCallback(
    async (previous: RenameState, form: FormData): Promise<RenameState> => {
      const result = await withUpdateFeedback<RenameState>(
        () => renameQuestAction(previous, form),
        (message) => ({ kind: "invalid", message }),
      );
      if (result.kind === "saved") {
        onClose(true);
      }
      return result;
    },
    [onClose],
  );
  const [state, action, pending] = useActionState(save, IDLE);
  const focus = useCallback((input: HTMLInputElement | null): void => {
    input?.focus();
    input?.select();
  }, []);
  const cancel = useCallback((): void => {
    onClose();
  }, [onClose]);
  const cancelOnEscape = useCallback(
    (event: KeyboardEvent<HTMLElement>): void => {
      if (event.key === "Escape" && !pending) {
        event.preventDefault();
        onClose();
      }
    },
    [onClose, pending],
  );
  let error: string | undefined;
  if (state.kind === "invalid") {
    error = state.message;
  }
  return (
    <form
      action={action}
      className="flex min-w-0 flex-col gap-2"
      noValidate={true}
    >
      <input type="hidden" name="questId" value={questId} />
      <TextField
        label={QUEST_COPY.titleLabel}
        name="name"
        value={draft}
        onChange={updateDraft}
        maxLength={QUEST_NAME_MAX_LENGTH}
        error={error}
        onKeyDown={cancelOnEscape}
        readOnly={pending}
        ref={focus}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          aria-busy={pending}
          disabled={pending}
          onKeyDown={cancelOnEscape}
        >
          {QUEST_COPY.saveTitle}
        </Button>
        <Button
          variant="quiet"
          disabled={pending}
          onClick={cancel}
          onKeyDown={cancelOnEscape}
        >
          {QUEST_COPY.cancelTitle}
        </Button>
      </div>
    </form>
  );
}

function QuestStatusButton({
  questId,
  status,
  onSaved,
}: {
  readonly questId: QuestId;
  readonly status: QuestStatus;
  readonly onSaved: () => void;
}): JSX.Element {
  const { label, variant } = STATUS_CONTROL[status];
  const [problem, changeStatus, pending] = useActionState(
    async (): Promise<string | undefined> => {
      const error = await withUpdateFeedback(
        () => changeQuestStatusAction({ questId, status }),
        (message) => message,
      );
      if (error === undefined) {
        onSaved();
      }
      return error;
    },
    undefined,
  );
  return (
    <form
      action={changeStatus}
      className="flex min-w-0 flex-col items-start gap-2"
    >
      <Button
        type="submit"
        variant={variant}
        aria-busy={pending}
        disabled={pending}
      >
        {label}
      </Button>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </form>
  );
}

function QuestSettings({
  quest: { id, name, life, status },
  membersLink,
}: {
  readonly quest: Pick<Quest, "id" | "name" | "life" | "status">;
  readonly membersLink?: ReactNode;
}): JSX.Element {
  const settingsRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const changeOpen = useCallback((open: boolean): void => {
    if (open) {
      setSaved(false);
    }
    setEditing(open);
  }, []);
  const close = useCallback((didSave = false): void => {
    setSaved(didSave);
    setEditing(false);
  }, []);
  const restoreFocus = useCallback((): void => {
    settingsRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="flex min-w-0 items-start gap-2">
      {status === "deleted" && (
        <QuestStatusButton
          questId={id}
          status="active"
          onSaved={restoreFocus}
        />
      )}
      {membersLink}
      <Dialog.Root open={editing} onOpenChange={changeOpen}>
        <Dialog.Trigger asChild={true}>
          <SettingsButton
            label={QUEST_COPY.settings}
            iconSize="choice"
            ref={settingsRef}
          />
        </Dialog.Trigger>
        <Dialog.Portal>
          <DialogShade />
          <DialogSurface
            aria-describedby={undefined}
            onEscapeKeyDown={preventDismiss}
            onPointerDownOutside={preventDismiss}
          >
            <Dialog.Title asChild={true}>
              <Heading>{QUEST_COPY.settings}</Heading>
            </Dialog.Title>
            <NameEditor questId={id} name={name} onClose={close} />
            {!life && status === "active" && (
              <QuestStatusButton
                questId={id}
                status="deleted"
                onSaved={close}
              />
            )}
          </DialogSurface>
        </Dialog.Portal>
      </Dialog.Root>
      <div className="sr-only">
        <FormStatus>{saved === true && QUEST_COPY.titleSaved}</FormStatus>
      </div>
    </div>
  );
}

export { QuestSettings };
