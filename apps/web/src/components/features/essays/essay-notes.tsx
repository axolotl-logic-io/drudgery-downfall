"use client";

import {
  type JSX,
  type MouseEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { LocalTime } from "@/components/base/local-time.tsx";
import { NoteEditor } from "@/components/features/notes/note-editor.tsx";
import {
  NoteBody,
  NoteEntry,
  NoteList,
} from "@/components/features/notes/note-list.tsx";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { NoteSaveResult } from "@/domain/features/notes/plain-note.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

const COPY: typeof ESSAY_COPY.notes = ESSAY_COPY.notes;

// Add a note's place among the notes' ids.
const ADD = "add";

// The Notes tab of an essay's grimoire panel: the essay's notes, newest
// first, with Add a note, Edit and Delete.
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
  const { busy: deleting, request } = useRequest(COPY.failed);
  const rootRef = useRef<HTMLDivElement>(null);
  // Whose button takes the focus lost with an editor or a note: a note's
  // Edit, by the note's id, or Add a note.
  const refocusRef = useRef<string | undefined>(undefined);
  const busy = editor !== undefined || deleting;
  const add = useCallback((): void => {
    setEditor("new");
  }, []);
  const stop = useCallback((): void => {
    refocusRef.current = ADD;
    setEditor(undefined);
  }, []);
  useLayoutEffect(() => {
    const target = refocusRef.current;
    if (busy || target === undefined) {
      return;
    }
    refocusRef.current = undefined;
    if (document.activeElement === document.body) {
      rootRef.current
        ?.querySelector<HTMLButtonElement>(`[data-note="${target}"]`)
        ?.focus();
    }
  }, [busy]);
  const save = useCallback(
    (text: string): Promise<NoteSaveResult> => {
      let id: string | undefined;
      if (editor !== undefined && editor !== "new") {
        ({ id } = editor);
      }
      return saveEssayNoteAction({ ...address, id, text });
    },
    [address, editor],
  );
  const edit = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      const { note } = event.currentTarget.dataset;
      setEditor(notes.find(({ id }) => id === note));
    },
    [notes],
  );
  const remove = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      const { note: id } = event.currentTarget.dataset;
      const at = notes.findIndex((note) => note.id === id);
      refocusRef.current = id;
      reportAsyncEventFailure(
        request(async () => {
          const result = await saveEssayNoteAction({
            ...address,
            id,
            text: "",
          });
          if (result.ok) {
            refocusRef.current = (notes[at + 1] ?? notes[at - 1])?.id ?? ADD;
          }
          return result;
        }),
      );
    },
    [address, notes, request],
  );
  function form(initial: string): JSX.Element {
    return (
      <NoteEditor
        initial={initial}
        label={COPY.field}
        onSave={save}
        onDone={stop}
        copy={COPY}
        maxLength={NOTE_MAX}
      />
    );
  }
  function row(note: EssayNote): JSX.Element {
    if (editor !== undefined && editor !== "new" && editor.id === note.id) {
      return <NoteEntry key={note.id}>{form(note.text)}</NoteEntry>;
    }
    return (
      <NoteEntry key={note.id}>
        <NoteBody
          text={note.text}
          metadata={
            <>
              <LocalTime dateTime={note.createdAt} detail="day" />
              <Button
                variant="link"
                size="sm"
                onClick={edit}
                aria-label={COPY.edit}
                data-note={note.id}
                disabled={busy}
              >
                {COPY.edit}
              </Button>
              <Button
                variant="link"
                size="sm"
                onClick={remove}
                aria-label={COPY.delete}
                data-note={note.id}
                disabled={busy}
              >
                {COPY.delete}
              </Button>
            </>
          }
        />
      </NoteEntry>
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
      <p className="text-muted">{COPY.empty}</p>
    );
  return (
    <div className="grid min-w-0 gap-4" ref={rootRef}>
      {top}
      {list}
    </div>
  );
}

export { EssayNotes };
