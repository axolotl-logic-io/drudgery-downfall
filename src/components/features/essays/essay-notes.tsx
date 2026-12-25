"use client";

import { type JSX, useCallback, useRef, useState } from "react";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { EmptyText } from "@/components/base/form-message.tsx";
import { LocalTime } from "@/components/base/local-time.tsx";
import { NoteEditor } from "@/components/features/notes/note-editor.tsx";
import {
  NoteBody,
  NoteEntry,
  NoteList,
} from "@/components/features/notes/note-list.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  EssayNote,
  NoteAnswer,
  RemovedNote,
} from "@/domain/features/essays/essay-note.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import { noteExcerpt } from "@/util/features/notes/note-excerpt.ts";

const COPY: typeof ESSAY_COPY.notes = ESSAY_COPY.notes;

// Add a note's place among the notes' ids.
const ADD = "add";

// A note with Edit and Remove. Edit takes the focus by the note's id.
function EssayNoteRow({
  note,
  busy,
  onEdit,
  onRemove,
}: {
  readonly note: EssayNote;
  readonly busy: boolean;
  readonly onEdit: (note: EssayNote) => void;
  readonly onRemove: (note: EssayNote) => void;
}): JSX.Element {
  function edit(): void {
    onEdit(note);
  }
  function remove(): void {
    onRemove(note);
  }
  const excerpt = noteExcerpt(note.text);
  return (
    <NoteEntry>
      <NoteBody
        text={note.text}
        metadata={
          <>
            <LocalTime dateTime={note.createdAt} detail="day" />
            <Button
              variant="link"
              size="sm"
              onClick={edit}
              aria-label={COPY.editNote(excerpt)}
              data-note={note.id}
              disabled={busy}
            >
              {COPY.edit}
            </Button>
            <Button
              variant="link"
              tone="danger"
              size="sm"
              onClick={remove}
              aria-label={COPY.removeNote(excerpt)}
              disabled={busy}
            >
              {COPY.remove}
            </Button>
          </>
        }
      />
    </NoteEntry>
  );
}

// The Notes tab of an essay's grimoire panel: the essay's notes, newest
// first, with Add a note, Edit and Remove. A removal offers Undo.
function EssayNotes({
  address,
  notes,
}: {
  readonly address: EssayAddress;
  readonly notes: readonly EssayNote[];
}): JSX.Element {
  const [editor, setEditor] = useState<EssayNote | "new" | undefined>(
    undefined,
  );
  const show = useNotification();
  const report = useCallback(
    (problem: string | undefined): void => {
      show(problem, { error: true });
    },
    [show],
  );
  const { busy: removing, request } = useRequest(COPY.removeFailed, report);
  const { request: requestUndo } = useRequest(COPY.restoreFailed, report);
  const rootRef = useRef<HTMLDivElement>(null);
  const busy = editor !== undefined || removing;
  const focusNext = useNextFocus(!busy);
  // The focus lost with an editor or a note goes to a note's Edit, by the
  // note's id, or to Add a note.
  function refocus(target: string | undefined): void {
    focusNext(() =>
      document.activeElement === document.body
        ? rootRef.current?.querySelector<HTMLElement>(`[data-note="${target}"]`)
        : undefined,
    );
  }
  function add(): void {
    setEditor("new");
  }
  function stop(): void {
    refocus(editor === undefined || editor === "new" ? ADD : editor.id);
    setEditor(undefined);
  }
  // newer is the text that the editor showed after another member's change.
  async function save(text: string, newer?: string): Promise<NoteAnswer> {
    let id: string | undefined;
    let opened: string | undefined;
    let message: string = COPY.added;
    if (editor !== undefined && editor !== "new") {
      ({ id } = editor);
      opened = newer ?? editor.text;
      message = COPY.saved;
    }
    show(undefined);
    const result = await saveEssayNoteAction({ ...address, id, opened, text });
    if (result.kind === "saved") {
      show(message);
    }
    return result;
  }
  async function restoreNote(undo: RemovedNote): Promise<ActionResult> {
    const result = await saveEssayNoteAction({ ...address, undo });
    if (result.kind === "saved") {
      show(COPY.restored);
    }
    return result;
  }
  function remove(note: EssayNote): void {
    const { id } = note;
    const at = notes.indexOf(note);
    refocus(id);
    reportAsyncEventFailure(
      request(async () => {
        const result = await saveEssayNoteAction({
          ...address,
          id,
          text: "",
        });
        if (result.kind === "saved") {
          refocus((notes[at + 1] ?? notes[at - 1])?.id ?? ADD);
          const { undo } = result;
          show(
            COPY.removed,
            undo && {
              action: {
                label: ESSAY_COPY.undo,
                run: (): Promise<boolean> =>
                  requestUndo(() => restoreNote(undo)),
              },
            },
          );
        }
        return result;
      }),
    );
  }
  function form(initial: string): JSX.Element {
    return <NoteEditor initial={initial} onSave={save} onClose={stop} />;
  }
  function row(note: EssayNote): JSX.Element {
    if (editor !== undefined && editor !== "new" && editor.id === note.id) {
      return <NoteEntry key={note.id}>{form(note.text)}</NoteEntry>;
    }
    return (
      <EssayNoteRow
        key={note.id}
        note={note}
        busy={busy}
        onEdit={setEditor}
        onRemove={remove}
      />
    );
  }
  const top =
    editor === "new" ? (
      form("")
    ) : (
      <Button
        variant="secondary"
        icon="plus"
        className="justify-center"
        data-note={ADD}
        disabled={busy}
        onClick={add}
      >
        {COPY.add}
      </Button>
    );
  const list =
    notes.length > 0 ? (
      <NoteList aria-label={COPY.heading}>{notes.map(row)}</NoteList>
    ) : (
      <EmptyText>{COPY.empty}</EmptyText>
    );
  return (
    <div className="grid min-w-0 gap-4" ref={rootRef}>
      {top}
      {list}
    </div>
  );
}

export { EssayNotes };
