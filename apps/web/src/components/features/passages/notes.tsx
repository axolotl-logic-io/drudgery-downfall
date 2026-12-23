"use client";

import {
  type JSX,
  type MouseEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { saveZoteroNoteAction } from "@/actions/features/zotero/zotero-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { NoteEditor } from "@/components/features/notes/note-editor.tsx";
import {
  NoteBody,
  NoteEntry,
  NoteList,
} from "@/components/features/notes/note-list.tsx";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReferenceNote } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

const COPY: typeof ZOTERO_COPY.notes = ZOTERO_COPY.notes;

interface MarginNotes {
  readonly place: {
    readonly questId: GrimoireId;
    readonly listId: PassageId;
    readonly referenceId: ZoteroReferenceId;
  };
  readonly entry: string;
  readonly notes: readonly ZoteroReferenceNote[];
  readonly numerals: readonly string[];
  readonly open: boolean;
}

function Notes(subject: MarginNotes): JSX.Element | null {
  const rootRef = useRef<HTMLElement | null>(null);
  const focusRef = useRef<string | undefined>(undefined);
  const [editor, setEditor] = useState<ZoteroReferenceNote | "new" | undefined>(
    undefined,
  );
  const isEditing = editor !== undefined;
  const { notes, open } = subject;
  const attach = useCallback((node: HTMLElement | null): void => {
    rootRef.current = node;
  }, []);
  useLayoutEffect(() => {
    if (isEditing || focusRef.current === undefined) {
      return;
    }
    const root = rootRef.current;
    const target = root?.querySelector<HTMLElement>(
      `[data-note-focus="${focusRef.current}"]`,
    );
    (
      target ?? root?.querySelector<HTMLElement>('[data-note-focus="add"]')
    )?.focus();
    focusRef.current = undefined;
  });
  const add = useCallback((): void => {
    setEditor("new");
  }, []);
  const edit = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      const { noteFocus } = event.currentTarget.dataset;
      setEditor(notes.find(({ id }) => id === noteFocus));
    },
    [notes],
  );
  const stop = useCallback((): void => {
    focusRef.current = "add";
    if (editor !== undefined && editor !== "new") {
      focusRef.current = editor.id;
    }
    setEditor(undefined);
  }, [editor]);
  const save = useCallback(
    async (text: string) => {
      let noteId: ZoteroReferenceNote["id"] | undefined;
      if (editor !== undefined && editor !== "new" && "waiting" in editor) {
        noteId = editor.id;
      }
      return await saveZoteroNoteAction({ ...subject.place, noteId }, text);
    },
    [editor, subject.place],
  );
  let visible: readonly ZoteroReferenceNote[] = notes;
  if (
    editor !== undefined &&
    editor !== "new" &&
    !notes.some(({ id }) => id === editor.id)
  ) {
    visible = [...notes, editor];
  }
  function form(initial: string): JSX.Element {
    return (
      <NoteEditor
        initial={initial}
        label={COPY.field(subject.entry)}
        onSave={save}
        onDone={stop}
        copy={COPY}
        maxLength={NOTE_MAX}
      />
    );
  }
  function row(note: ZoteroReferenceNote, index: number): JSX.Element {
    if (editor !== undefined && editor !== "new" && editor.id === note.id) {
      return <NoteEntry key={note.id}>{form(editor.text)}</NoteEntry>;
    }
    const numeral = subject.numerals[index] ?? "";
    let sync = <span>{COPY.inZotero}</span>;
    if (note.waiting) {
      sync = <span className="italic">{COPY.waiting}</span>;
    }
    return (
      <NoteEntry key={note.id}>
        <span className="absolute -start-note-key top-0 font-initial text-xs leading-snug font-semibold text-rubric not-italic">
          <span aria-hidden="true">{numeral}</span>
          <span className="sr-only">{COPY.key(numeral)}</span>
        </span>
        <NoteBody
          text={note.text}
          metadata={
            <>
              {note.author !== undefined && <span>{note.author}</span>}
              {sync}
              {open && note.editable === true && (
                <Button
                  variant="link"
                  size="sm"
                  onClick={edit}
                  aria-label={COPY.editFor(numeral)}
                  data-note-focus={note.id}
                  disabled={isEditing}
                >
                  {COPY.edit}
                </Button>
              )}
            </>
          }
        />
      </NoteEntry>
    );
  }
  if (!open && visible.length === 0 && editor === undefined) {
    return null;
  }
  return (
    <div
      ref={attach}
      className="flex basis-full flex-col gap-2 ps-zotero-notes pt-1 @works/works:w-64 @works/works:flex-none @works/works:ps-4 @works/works:pt-0"
    >
      {visible.length > 0 && (
        <NoteList aria-label={COPY.heading}>{visible.map(row)}</NoteList>
      )}
      {editor === "new" && form("")}
      {open && editor !== "new" && (
        <Button
          variant="link"
          size="sm"
          icon="plus"
          className="self-start"
          aria-label={COPY.addFor(subject.entry)}
          data-note-focus="add"
          disabled={isEditing}
          onClick={add}
        >
          {COPY.add}
        </Button>
      )}
    </div>
  );
}

export { Notes };
