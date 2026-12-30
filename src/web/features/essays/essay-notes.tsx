"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef, useState } from "react";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  EssayNote,
  NoteAnswer,
  RemovedNote,
  SavedNote,
} from "@/domain/features/essays/essay-note.ts";
import { Button } from "@/web/base/button.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { LocalTime } from "@/web/base/local-time.tsx";
import { NoteEditor } from "@/web/features/notes/note-editor.tsx";
import { NoteBody, NoteEntry, NoteList } from "@/web/features/notes/note-list.tsx";
import { noteExcerpt } from "@/web/shared/features/notes/note-excerpt.ts";
import { type ActionNotice, useAction } from "@/web/shared/use-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

const ADD = "add";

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
  const t = useTranslations();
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
              aria-label={t("essay.notes.editNote", { excerpt })}
              data-note={note.id}
              disabled={busy}
            >
              {t("essay.notes.edit")}
            </Button>
            <Button
              variant="link"
              tone="danger"
              size="sm"
              onClick={remove}
              aria-label={t("essay.notes.removeNote", { excerpt })}
              disabled={busy}
            >
              {t("essay.notes.remove")}
            </Button>
          </>
        }
      />
    </NoteEntry>
  );
}

function EssayNotes({
  address,
  notes,
}: {
  readonly address: EssayAddress;
  readonly notes: readonly EssayNote[];
}): JSX.Element {
  const t = useTranslations();
  const [editor, setEditor] = useState<EssayNote | "new" | undefined>(undefined);
  const { busy: removing, start: startRemoving } = useAction(t("essay.notes.removeFailed"));
  const { run: runRestore } = useAction(t("essay.notes.restoreFailed"));
  const rootRef = useRef<HTMLDivElement>(null);
  const busy = editor !== undefined || removing;
  const focusNext = useNextFocus(!busy);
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
  function save(text: string, newer?: string): Promise<NoteAnswer> {
    if (editor === undefined || editor === "new") {
      return saveEssayNoteAction({ ...address, text });
    }
    return saveEssayNoteAction({
      ...address,
      id: editor.id,
      opened: newer ?? editor.text,
      text,
    });
  }
  function didRestore(undo: RemovedNote): Promise<boolean> {
    return runRestore(() => saveEssayNoteAction({ ...address, undo }), {
      notice: t("essay.notes.restored"),
    });
  }
  function remove(note: EssayNote): void {
    const { id } = note;
    const at = notes.indexOf(note);
    refocus(id);
    startRemoving(() => saveEssayNoteAction({ ...address, id, text: "" }), {
      onSaved: () => {
        refocus((notes[at + 1] ?? notes[at - 1])?.id ?? ADD);
      },
      notice: ({ undo }: SavedNote): ActionNotice => ({
        message: t("essay.notes.removed"),
        undo: undo && ((): Promise<boolean> => didRestore(undo)),
      }),
    });
  }
  function form(initial: string, saved: string): JSX.Element {
    return <NoteEditor initial={initial} saved={saved} onSave={save} onClose={stop} />;
  }
  function row(note: EssayNote): JSX.Element {
    if (editor !== undefined && editor !== "new" && editor.id === note.id) {
      return <NoteEntry key={note.id}>{form(note.text, t("essay.notes.saved"))}</NoteEntry>;
    }
    return (
      <EssayNoteRow key={note.id} note={note} busy={busy} onEdit={setEditor} onRemove={remove} />
    );
  }
  const top =
    editor === "new" ? (
      form("", t("essay.notes.added"))
    ) : (
      <Button
        variant="secondary"
        icon="plus"
        className="justify-center"
        data-note={ADD}
        disabled={busy}
        onClick={add}
      >
        {t("essay.notes.add")}
      </Button>
    );
  const list =
    notes.length > 0 ? (
      <NoteList aria-label={t("essay.notes.heading")}>{notes.map(row)}</NoteList>
    ) : (
      <EmptyText>{t("essay.notes.empty", { button: t("essay.notes.add") })}</EmptyText>
    );
  return (
    <div className="grid min-w-0 gap-4" ref={rootRef}>
      {top}
      {list}
    </div>
  );
}

export { EssayNotes };
