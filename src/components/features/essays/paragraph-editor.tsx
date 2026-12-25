"use client";

import { type JSX, type RefObject, useRef } from "react";
import { BackLink } from "@/components/base/back-link.tsx";
import { Button } from "@/components/base/button.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { Heading } from "@/components/base/typography.tsx";
import {
  CitationDetails,
  CitationPicker,
  CitationSheet,
} from "@/components/features/essays/citation-sheet.tsx";
import { OutlineDialog } from "@/components/features/essays/outline-dialog.tsx";
import { ParagraphConflictPanel } from "@/components/features/essays/paragraph-conflict.tsx";
import { SurroundingParagraphs } from "@/components/features/essays/paragraph-context.tsx";
import { ParagraphLeaveDialog } from "@/components/features/essays/paragraph-dialogs.tsx";
import { ParagraphDock } from "@/components/features/essays/paragraph-dock.tsx";
import { ParagraphField } from "@/components/features/essays/paragraph-field.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  ParagraphEditorView,
  ParagraphTarget,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";
import {
  paragraphGone,
  useParagraphDraft,
} from "@/hooks/features/essays/use-paragraph-draft.ts";
import { useParagraphMove } from "@/hooks/features/essays/use-paragraph-move.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { essayPath, paragraphPath } from "@/util/features/essays/essay-path.ts";

function SectionHeading({
  view: { section, current },
  busy,
  moveRef,
  onOpenMove,
}: {
  readonly view: ParagraphEditorView;
  readonly busy: boolean;
  readonly moveRef: RefObject<HTMLButtonElement | null>;
  readonly onOpenMove: () => void;
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-2">
      <Heading className="wrap-anywhere">{section ?? COPY.noSection}</Heading>
      {current !== undefined && (
        <Button
          ref={moveRef}
          className="shrink-0 whitespace-nowrap"
          variant="link"
          disabled={busy}
          onClick={onOpenMove}
          icon="section"
        >
          {COPY.moveTo}
        </Button>
      )}
    </div>
  );
}

// The sheet that picks a citation's reference or edits the citation.
function CitationDialog({
  editor,
  collections,
}: {
  readonly editor: ReturnType<typeof useParagraphDraft>["citationEditor"];
  readonly collections: ParagraphEditorView["collections"];
}): JSX.Element | undefined {
  const { citationSheet, activeCitation } = editor;
  const fieldRef = useRef<HTMLInputElement>(null);
  if (citationSheet === undefined) {
    return undefined;
  }
  return (
    <CitationSheet
      title={
        citationSheet.kind === "picker" ? COPY.citationPicker : COPY.citation
      }
      fieldRef={fieldRef}
      onClose={editor.closeCitation}
      finalFocus={editor.restoreCitationFocus}
    >
      {citationSheet.kind === "picker" && (
        <CitationPicker
          collections={collections}
          onChoose={editor.selectReference}
        />
      )}
      {citationSheet.kind === "details" && activeCitation !== undefined && (
        <CitationDetails
          fieldRef={fieldRef}
          citation={activeCitation}
          onSave={editor.editCitation}
          onRemove={editor.removeCitation}
          onReplace={editor.replaceCitation}
        />
      )}
    </CitationSheet>
  );
}

// Why the last save or join failed, or that a refresh found the paragraph gone.
function ParagraphProblem({
  problem,
  removed,
  target,
}: {
  readonly problem: string | undefined;
  readonly removed: boolean;
  readonly target: ParagraphTarget;
}): JSX.Element | undefined {
  if (problem !== undefined) {
    return <Alert>{problem}</Alert>;
  }
  if (!removed) {
    return undefined;
  }
  return <Alert>{paragraphGone(target)}</Alert>;
}

function ParagraphEditor({
  address,
  title,
  target,
  view,
  removed = false,
}: {
  readonly address: EssayAddress;
  readonly title: string;
  readonly target: ParagraphTarget;
  readonly view: ParagraphEditorView;
  // The essay no longer has the paragraph, or the place for a new one.
  readonly removed?: boolean;
}): JSX.Element {
  const show = useNotification();
  const {
    draft,
    canSave,
    busy,
    startSave,
    conflict,
    problem,
    edit,
    goTo,
    save,
    overwrite,
    acceptSaved,
    leaving,
    stay,
    restoreLeaveFocus,
    saveAndLeave,
    discardAndLeave,
    citationEditor,
  } = useParagraphDraft(address, target, view, show);
  const {
    moveRef,
    openMove,
    moving,
    moveProblem,
    closeMove,
    restoreMoveFocus,
    submitMove,
  } = useParagraphMove(address, show, { busy, startSave });
  const { paragraphs, index, current } = view;
  const hydrated = useIsHydrated();

  function openParagraph({ id }: ParagraphView): void {
    goTo({ kind: "route", href: paragraphPath(address, { id }) });
  }
  function saveHere(): void {
    save();
  }
  function join(): void {
    save({ join: true });
  }
  const total = paragraphs.length + Number(current === undefined);
  return (
    <PageWorkspace inset="padded-above-dock" gap={3}>
      <header className="flex min-w-0 items-center justify-between gap-2">
        <BackLink
          className="min-w-0"
          href={essayPath(address)}
          aria-label={COPY.backToEssay(title)}
        >
          {title}
        </BackLink>
        <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 font-heading whitespace-nowrap text-muted tabular-nums">
          <span>{COPY.paragraphPlace(index + 1, total)}</span>
          <Button
            busy={busy && conflict === undefined}
            disabled={!canSave}
            onClick={saveHere}
          >
            {COPY.save}
          </Button>
        </div>
      </header>
      <SectionHeading
        view={view}
        busy={busy}
        moveRef={moveRef}
        onOpenMove={openMove}
      />
      <SurroundingParagraphs view={view} busy={busy} onOpen={openParagraph}>
        <div
          className="grid min-w-0 gap-3 lg:[&[data-conflict=true]]:grid-cols-2"
          data-conflict={conflict !== undefined}
        >
          <ParagraphField
            fieldRef={citationEditor.fieldRef}
            onCaret={citationEditor.rememberCaret}
            citations={citationEditor.citations}
            selectedMarker={citationEditor.activeMarker}
            draft={draft}
            busy={busy || !hydrated}
            onText={edit}
            onCitation={citationEditor.openCitation}
          />
          {conflict !== undefined && (
            <ParagraphConflictPanel
              conflict={conflict}
              busy={busy}
              onOverwrite={overwrite}
              onAcceptSaved={acceptSaved}
            />
          )}
        </div>
      </SurroundingParagraphs>
      <ParagraphProblem
        problem={problem}
        removed={removed && !busy && conflict === undefined}
        target={target}
      />
      <ParagraphDock
        view={view}
        busy={busy}
        onMove={goTo}
        onOpenPicker={citationEditor.openPicker}
      />
      {view.canJoin === true && (
        <Button
          className="-ms-1 self-start text-start"
          variant="link"
          disabled={busy || conflict !== undefined}
          onClick={join}
        >
          {COPY.join}
        </Button>
      )}
      <CitationDialog editor={citationEditor} collections={view.collections} />
      {moving && current !== undefined && (
        <OutlineDialog
          mode={{
            kind: "move",
            node: {
              id: current.id,
              kind: "paragraph",
              parentId: view.sectionId,
              content: current.text,
            },
          }}
          nodes={view.sections}
          busy={busy}
          problem={moveProblem}
          onSave={submitMove}
          onClose={closeMove}
          finalFocus={restoreMoveFocus}
        />
      )}
      {leaving !== undefined && (
        <ParagraphLeaveDialog
          busy={busy}
          onClose={stay}
          finalFocus={restoreLeaveFocus}
          onDiscard={discardAndLeave}
          onSaveAndLeave={saveAndLeave}
        />
      )}
    </PageWorkspace>
  );
}

export { ParagraphEditor };
