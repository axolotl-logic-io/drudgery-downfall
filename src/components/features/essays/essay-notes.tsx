"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef, useState } from "react";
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
  const [editor, setEditor] = useState<EssayNote | "new" | undefined>(
    undefined,
  );
  const show = useNotification();
  function report(problem: string | undefined): void {
    show(problem, { error: true });
  }
  const { busy: removing, request } = useRequest(
    t("essay.notes.removeFailed"),
    report,
  );
  const { request: requestUndo } = useRequest(
    t("essay.notes.restoreFailed"),
    report,
  );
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
  async function save(text: string, newer?: string): Promise<NoteAnswer> {
    let id: string | undefined;
    let opened: string | undefined;
    let message: string = t("essay.notes.added");
    if (editor !== undefined && editor !== "new") {
      ({ id } = editor);
      opened = newer ?? editor.text;
      message = t("essay.notes.saved");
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
      show(t("essay.notes.restored"));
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
            t("essay.notes.removed"),
            undo && {
              action: {
                label: t("essay.undo"),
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
        {t("essay.notes.add")}
      </Button>
    );
  const list =
    notes.length > 0 ? (
      <NoteList aria-label={t("essay.notes.heading")}>
        {notes.map(row)}
      </NoteList>
    ) : (
      <EmptyText>
        {t("essay.notes.empty", { button: t("essay.notes.add") })}
      </EmptyText>
    );
  return (
    <div className="grid min-w-0 gap-4" ref={rootRef}>
      {top}
      {list}
    </div>
  );
}

export { EssayNotes };
