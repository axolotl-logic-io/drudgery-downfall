"use client";

import type { JSX, SyntheticEvent } from "react";
import { chosenCalendarDay } from "@/client/features/passages/date-calendar-focus.ts";
import type { DateDialogProps } from "@/client/features/passages/date-dialog-state.ts";
import { editorFor } from "@/client/features/passages/passage-changes.ts";
import { SpellComposer } from "@/client/features/passages/spell-composer.tsx";
import { FormDialog } from "@/client/shared/form-dialog.tsx";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";

const COPY: typeof DATES_COPY.dialog = DATES_COPY.dialog;

// The dialog's forms are in other forms in React's tree, such as the add
// box's, so their submits stop here instead of reaching them.
function stopSubmit(event: SyntheticEvent): void {
  event.stopPropagation();
}

// The chosen day takes focus when the dialog opens.
function focusChosenDay(popup: HTMLDivElement): HTMLElement | true {
  return chosenCalendarDay(popup) ?? true;
}

function DateDialog({
  opened,
  open,
  setOpen,
  save,
  closed,
}: DateDialogProps): JSX.Element | null {
  if (opened === undefined) {
    return null;
  }
  return (
    <FormDialog
      title={opened.title}
      closeLabel={COPY.close}
      open={open}
      onOpenChange={setOpen}
      trigger={null}
      onOpenAutoFocus={focusChosenDay}
      onCloseAutoFocus={closed}
    >
      <div onSubmit={stopSubmit}>
        <SpellComposer
          initial={opened.draft.text}
          field={{ label: COPY.text }}
          date={{
            destination: "date",
            today: opened.today,
            initialDay: opened.draft.day,
            fixedText: opened.fixedText,
          }}
          dialog={{
            cancelLabel: COPY.cancel,
            submitLabel: opened.submit,
            ...(opened.saving !== undefined && { pending: opened.saving }),
          }}
          save={save}
          validate={opened.validate ?? editorFor("date").validate}
        />
      </div>
    </FormDialog>
  );
}

export { DateDialog };
