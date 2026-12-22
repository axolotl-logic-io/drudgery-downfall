"use client";

import { type JSX, type RefObject, useCallback } from "react";
import { BackLink } from "@/components/ui/back-link.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Alert } from "@/components/ui/form-message.tsx";
import { PageWorkspace } from "@/components/ui/page-workspace.tsx";
import { Heading } from "@/components/ui/typography.tsx";
import { ESSAY_COPY as COPY } from "@/copy/essay.ts";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type {
  ParagraphConflict,
  ParagraphEditorView,
  ParagraphTarget,
} from "@/domain/essays/paragraph.ts";
import { useNotification } from "@/hooks/use-notification.ts";
import {
  type ParagraphContext,
  useParagraphContext,
} from "@/hooks/use-paragraph-context.ts";
import {
  type ParagraphDraft,
  useParagraphDraft,
} from "@/hooks/use-paragraph-draft.ts";
import { useParagraphMove } from "@/hooks/use-paragraph-move.ts";
import { useParagraphNavigation } from "@/hooks/use-paragraph-navigation.ts";
import { paragraphText } from "@/shared/text/essays/paragraph.ts";
import { EssayDock } from "./essay-dock.tsx";
import { DOCK_ACTION } from "./essay-dock-classes.ts";
import { ContextParagraph } from "./paragraph-context.tsx";
import {
  ParagraphCitationDialog,
  ParagraphContextSheet,
  ParagraphLeaveDialog,
  ParagraphMoveDialog,
} from "./paragraph-dialogs.tsx";
import { ParagraphField } from "./paragraph-field.tsx";

function ConflictPanel({
  conflict,
  busy,
  overwrite,
  acceptSaved,
}: {
  readonly conflict: ParagraphConflict;
  readonly busy: boolean;
  readonly overwrite: () => void;
  readonly acceptSaved: () => void;
}): JSX.Element {
  const time = conflict.savedAt;
  return (
    <aside className="grid min-w-0 content-start gap-2 rounded-control border border-line bg-background p-3 wrap-anywhere">
      <Alert>{COPY.conflict}</Alert>
      <Heading as="h3">{COPY.savedText}</Heading>
      <p className="text-sm text-muted">
        {COPY.savedBy(conflict.savedBy ?? COPY.unknownWriter)}
        <time dateTime={time.toISOString()}>
          {time.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
        </time>
      </p>
      <p className="font-heading text-lg whitespace-pre-wrap">
        {conflict.latest === undefined && COPY.paragraphRemoved}
        {conflict.latest !== undefined && paragraphText(conflict.latest)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={overwrite}>
          {COPY.saveAnyway}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={acceptSaved}>
          {COPY.acceptNewerText}
        </Button>
      </div>
    </aside>
  );
}

function SectionHeading({
  view: { section, current },
  busy,
  moveRef,
  openMove,
}: {
  readonly view: ParagraphEditorView;
  readonly busy: boolean;
  readonly moveRef: RefObject<HTMLButtonElement | null>;
  readonly openMove: () => void;
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-2">
      <Heading className="wrap-anywhere">{section ?? COPY.root}</Heading>
      {current !== undefined && (
        <Button
          ref={moveRef}
          className="shrink-0 whitespace-nowrap"
          variant="link"
          disabled={busy}
          onClick={openMove}
          icon="section"
        >
          {COPY.moveTo}
        </Button>
      )}
    </div>
  );
}

function ParagraphDock({
  busy,
  context: {
    previous,
    next,
    contextMode,
    contextOpen,
    setContextOpen,
    selectContext,
  },
  movePrevious,
  moveNext,
  openPicker,
}: {
  readonly busy: boolean;
  readonly context: ParagraphContext;
  readonly movePrevious: () => void;
  readonly moveNext: () => void;
  readonly openPicker: ParagraphDraft["openPicker"];
}): JSX.Element {
  return (
    <EssayDock label={COPY.paragraphDock} paragraph={true}>
      <Button
        className={DOCK_ACTION}
        size="sm"
        variant="secondary"
        disabled={busy || previous === undefined}
        onClick={movePrevious}
        icon="chevron-left"
      >
        {COPY.previous}
      </Button>
      <ParagraphContextSheet
        busy={busy}
        mode={contextMode}
        open={contextOpen}
        onOpenChange={setContextOpen}
        select={selectContext}
      />
      <Button
        className={DOCK_ACTION}
        size="sm"
        disabled={busy}
        onClick={openPicker}
        icon="sparkle"
      >
        {COPY.cite}
      </Button>
      <Button
        className={DOCK_ACTION}
        size="sm"
        variant="secondary"
        disabled={busy || next === undefined}
        onClick={moveNext}
        icon="chevron-right"
      >
        {COPY.next}
      </Button>
    </EssayDock>
  );
}

function ParagraphEditor({
  address,
  title,
  target,
  view,
}: {
  readonly address: EssayAddress;
  readonly title: string;
  readonly target: ParagraphTarget;
  readonly view: ParagraphEditorView;
}): JSX.Element {
  const show = useNotification();
  const {
    back,
    draft,
    dirty,
    saved,
    busy,
    startSave,
    conflict,
    problem,
    hydrated,
    edit,
    open,
    save,
    overwrite,
    acceptSaved,
    leaving,
    dismissLeave,
    restoreLeaveFocus,
    saveAndLeave,
    discardAndLeave,
    fieldRef,
    citations,
    activeMarker,
    openPicker,
    openCitation,
    rememberCaret,
    citationSheet,
    activeCitation,
    closeCitation,
    restoreCitationFocus,
    selectReference,
    editCitation,
    removeCitation,
    replaceCitation,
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
  const context = useParagraphContext(view, hydrated);
  const { before, after, beforeLabel, afterLabel } = context;
  const { openContext, movePrevious, moveNext } = useParagraphNavigation(
    address,
    { dirty, conflict, open, save },
    context,
  );

  const saveHere = useCallback((): void => {
    save();
  }, [save]);
  const join = useCallback((): void => {
    save({ join: true });
  }, [save]);
  const canSave =
    !busy && (dirty || saved === undefined) && conflict === undefined;
  const total = paragraphs.length + Number(current === undefined);
  return (
    <PageWorkspace
      inset="quest-without-bottom"
      flow="grid gap-3"
      className="list-page pb-paragraph-bottom sm:pb-0"
    >
      <header className="flex min-w-0 items-center justify-between gap-2">
        <BackLink
          className="min-w-0"
          href={back}
          aria-label={COPY.backToEssay(title)}
        >
          {title}
        </BackLink>
        <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 font-heading whitespace-nowrap text-muted tabular-nums">
          <span>{COPY.paragraphPlace(index + 1, total)}</span>
          <Button disabled={!canSave} onClick={saveHere}>
            {COPY.save}
          </Button>
        </div>
      </header>
      <SectionHeading
        view={view}
        busy={busy}
        moveRef={moveRef}
        openMove={openMove}
      />
      {before.map((paragraph) => (
        <ContextParagraph
          key={paragraph.id}
          paragraph={paragraph}
          position={beforeLabel}
          busy={busy}
          open={openContext}
        />
      ))}
      <div
        className="grid min-w-0 gap-3 lg:[&[data-conflict=true]]:grid-cols-2"
        data-conflict={conflict !== undefined}
      >
        <ParagraphField
          fieldRef={fieldRef}
          onCaret={rememberCaret}
          citations={citations}
          selectedMarker={activeMarker}
          draft={draft}
          busy={busy || !hydrated}
          onText={edit}
          onCitation={openCitation}
        />
        {conflict !== undefined && (
          <ConflictPanel
            conflict={conflict}
            busy={busy}
            overwrite={overwrite}
            acceptSaved={acceptSaved}
          />
        )}
      </div>
      {after.map((paragraph) => (
        <ContextParagraph
          key={paragraph.id}
          paragraph={paragraph}
          position={afterLabel}
          busy={busy}
          open={openContext}
        />
      ))}
      {problem !== "" && <Alert>{problem}</Alert>}
      <ParagraphDock
        busy={busy}
        context={context}
        movePrevious={movePrevious}
        moveNext={moveNext}
        openPicker={openPicker}
      />
      {view.canJoin === true && (
        <Button
          className="justify-self-start px-0 text-start"
          variant="link"
          disabled={busy || conflict !== undefined}
          onClick={join}
        >
          {COPY.join}
        </Button>
      )}
      {citationSheet !== undefined && (
        <ParagraphCitationDialog
          sheet={citationSheet}
          citation={activeCitation}
          collections={view.collections}
          close={closeCitation}
          restoreFocus={restoreCitationFocus}
          choose={selectReference}
          done={editCitation}
          remove={removeCitation}
          replace={replaceCitation}
        />
      )}
      {moving && current !== undefined && (
        <ParagraphMoveDialog
          paragraph={current}
          sectionId={view.sectionId}
          sections={view.sections}
          busy={busy}
          problem={moveProblem}
          submit={submitMove}
          close={closeMove}
          restoreFocus={restoreMoveFocus}
        />
      )}
      {leaving !== undefined && (
        <ParagraphLeaveDialog
          busy={busy}
          dismiss={dismissLeave}
          restoreFocus={restoreLeaveFocus}
          discard={discardAndLeave}
          saveAndLeave={saveAndLeave}
        />
      )}
    </PageWorkspace>
  );
}

export { ParagraphEditor };
