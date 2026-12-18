"use client";

import {
  type JSX,
  type MouseEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { saveEssayNoteAction } from "@/actions/essays/essay-actions.ts";
import { LocalTime } from "@/client/shared/local-time.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import { NoteEditor } from "@/client/shared/ui/note-editor.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type { EssayNote } from "@/shared/contracts/essays/essay-note.ts";
import {
  NOTE_MAX,
  type NoteSaveResult,
} from "@/shared/domain/notes/plain-note.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import {
  NoteBody,
  NoteEntry,
  NoteList,
} from "@/shared/presentation/ui/note-list.tsx";

const COPY: typeof ESSAY_COPY.notes = ESSAY_COPY.notes;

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
  const [deleting, startDeleting] = useTransition();
  const show = useNotification();
  const addRef = useRef<HTMLButtonElement>(null);
  const refocusRef = useRef(false);
  const busy = editor !== undefined || deleting;
  const add = useCallback((): void => {
    setEditor("new");
  }, []);
  const stop = useCallback((): void => {
    refocusRef.current = true;
    setEditor(undefined);
  }, []);
  // When the editor closes, focus moves back to Add a note.
  useLayoutEffect(() => {
    if (editor === undefined && refocusRef.current) {
      refocusRef.current = false;
      addRef.current?.focus();
    }
  }, [editor]);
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
      startDeleting(async () => {
        let result: NoteSaveResult = { ok: false };
        try {
          result = await saveEssayNoteAction({ ...address, id, text: "" });
        } catch {
          // The notification below reports the failure.
        }
        if (!result.ok) {
          show(result.message ?? COPY.failed, { error: true });
        }
      });
    },
    [address, show],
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
  let top = (
    <Button
      variant="secondary"
      icon="plus"
      className="justify-center"
      ref={addRef}
      disabled={busy}
      onClick={add}
    >
      {COPY.add}
    </Button>
  );
  if (editor === "new") {
    top = form("");
  }
  let list = <p className="text-muted">{COPY.empty}</p>;
  if (notes.length > 0) {
    list = <NoteList aria-label={COPY.heading}>{notes.map(row)}</NoteList>;
  }
  return (
    <div className="grid min-w-0 gap-4">
      {top}
      {list}
    </div>
  );
}

export { EssayNotes };
