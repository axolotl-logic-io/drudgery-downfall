"use client";

import {
  type JSX,
  type MouseEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { saveZoteroNoteAction } from "@/actions/zotero/zotero-actions.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { NoteEditor } from "@/client/shared/ui/note-editor.tsx";
import type { ZoteroReferenceNote } from "@/shared/contracts/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { NOTE_MAX } from "@/shared/domain/notes/plain-note.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import type { ZoteroReferenceId } from "@/shared/domain/zotero/zotero.ts";
import { ZOTERO_COPY } from "@/shared/presentation/copy/zotero.ts";
import {
  NoteBody,
  NoteEntry,
  NoteList,
} from "@/shared/presentation/ui/note-list.tsx";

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
  const busy = editor !== undefined;
  const { notes, open } = subject;
  const attach = useCallback((node: HTMLElement | null): void => {
    rootRef.current = node;
  }, []);
  useLayoutEffect(() => {
    if (busy || focusRef.current === undefined) {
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
        <span className="font-(family-name:--initial-font) text-(color:--rubric) absolute -start-note-key top-0 font-semibold text-xs not-italic leading-snug">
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
                  disabled={busy}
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
      className="flex @works/works:w-64 @works/works:flex-none basis-full flex-col gap-2 @works/works:ps-4 ps-zotero-notes @works/works:pt-0 pt-1"
    >
      {visible.length > 0 && (
        <NoteList aria-label={COPY.heading} variant="margin">
          {visible.map(row)}
        </NoteList>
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
          disabled={busy}
          onClick={add}
        >
          {COPY.add}
        </Button>
      )}
    </div>
  );
}

export { Notes };
