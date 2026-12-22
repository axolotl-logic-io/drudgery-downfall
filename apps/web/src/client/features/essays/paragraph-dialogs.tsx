"use client";

import type { JSX } from "react";
import type { CitationSheetMode } from "@/client/hooks/use-paragraph-citations.ts";
import type { ContextMode } from "@/client/hooks/use-paragraph-context.ts";
import { FormDialog } from "@/client/shared/form-dialog.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import { DialogActions } from "@/client/shared/ui/dialog-actions.tsx";
import type {
  Citation,
  CitationReference,
} from "@/shared/domain/essays/citation.ts";
import type { OutlineChange } from "@/shared/domain/essays/outline.ts";
import { ESSAY_COPY as COPY } from "@/shared/presentation/copy/essay.ts";
import type {
  ParagraphEditorView,
  ParagraphView,
} from "@/shared/presentation/essays/paragraph.ts";
import {
  CitationDetails,
  CitationPicker,
  CitationSheet,
} from "./citation-sheet.tsx";
import { DOCK_ACTION } from "./essay-dock-classes.ts";
import { OutlineDialog } from "./outline-dialog.tsx";
import { ContextSheet } from "./paragraph-context.tsx";

function ParagraphCitationDialog({
  sheet,
  citation,
  collections,
  close,
  restoreFocus,
  choose,
  done,
  remove,
  replace,
}: {
  readonly sheet: CitationSheetMode;
  readonly citation: Citation | undefined;
  readonly collections: ParagraphEditorView["collections"];
  readonly close: (shown: boolean) => void;
  readonly restoreFocus: () => boolean;
  readonly choose: (reference: CitationReference) => void;
  readonly done: (ownText: string | null) => void;
  readonly remove: () => void;
  readonly replace: () => void;
}): JSX.Element {
  return (
    <CitationSheet
      picker={sheet.kind === "picker"}
      close={close}
      restoreFocus={restoreFocus}
    >
      {sheet.kind === "picker" && (
        <CitationPicker collections={collections} choose={choose} />
      )}
      {sheet.kind === "details" && citation !== undefined && (
        <CitationDetails
          citation={citation}
          done={done}
          remove={remove}
          replace={replace}
        />
      )}
    </CitationSheet>
  );
}

function ParagraphLeaveDialog({
  busy,
  dismiss,
  restoreFocus,
  discard,
  saveAndLeave,
}: {
  readonly busy: boolean;
  readonly dismiss: (shown: boolean) => void;
  readonly restoreFocus: () => boolean;
  readonly discard: () => void;
  readonly saveAndLeave: () => void;
}): JSX.Element {
  return (
    <FormDialog
      title={COPY.unsaved}
      closeLabel={COPY.keepWriting}
      closeDisabled={busy}
      trigger={null}
      open={true}
      onOpenChange={dismiss}
      onCloseAutoFocus={restoreFocus}
    >
      <DialogActions>
        <Button variant="secondary" disabled={busy} onClick={discard}>
          {COPY.discard}
        </Button>
        <Button busy={busy} disabled={busy} onClick={saveAndLeave}>
          {COPY.saveAndLeave}
        </Button>
      </DialogActions>
    </FormDialog>
  );
}

function ParagraphMoveDialog({
  paragraph,
  sectionId,
  sections,
  busy,
  problem,
  submit,
  close,
  restoreFocus,
}: {
  readonly paragraph: ParagraphView;
  readonly sectionId: ParagraphEditorView["sectionId"];
  readonly sections: ParagraphEditorView["sections"];
  readonly busy: boolean;
  readonly problem: string;
  readonly submit: (change: OutlineChange) => void;
  readonly close: () => void;
  readonly restoreFocus: () => boolean;
}): JSX.Element {
  return (
    <OutlineDialog
      mode={{
        kind: "move",
        node: {
          id: paragraph.id,
          kind: "paragraph",
          parentId: sectionId,
          content: paragraph.text,
        },
      }}
      nodes={sections}
      busy={busy}
      problem={problem}
      submit={submit}
      close={close}
      restoreFocus={restoreFocus}
    />
  );
}

function ParagraphContextSheet({
  busy,
  mode,
  open,
  onOpenChange,
  select,
}: {
  readonly busy: boolean;
  readonly mode: ContextMode;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly select: (mode: ContextMode) => void;
}): JSX.Element {
  return (
    <ContextSheet
      trigger={
        <Button
          className={DOCK_ACTION}
          size="sm"
          variant="secondary"
          disabled={busy}
          icon="sidebar"
        >
          {COPY.context}
        </Button>
      }
      open={open}
      onOpenChange={onOpenChange}
      mode={mode}
      select={select}
    />
  );
}

export {
  ParagraphCitationDialog,
  ParagraphContextSheet,
  ParagraphLeaveDialog,
  ParagraphMoveDialog,
};
