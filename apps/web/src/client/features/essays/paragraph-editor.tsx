"use client";

import { type JSX, useCallback } from "react";
import { useNotification } from "@/client/hooks/use-notification.ts";
import { useParagraphContext } from "@/client/hooks/use-paragraph-context.ts";
import { useParagraphDraft } from "@/client/hooks/use-paragraph-draft.ts";
import { useParagraphMove } from "@/client/hooks/use-paragraph-move.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import type { EssayAddress } from "@/shared/domain/essays/essay-address.ts";
import {
  type ParagraphConflict,
  type ParagraphEditorView,
  type ParagraphTarget,
  type ParagraphView,
  paragraphText,
} from "@/shared/domain/essays/paragraph.ts";
import { ESSAY_COPY as COPY } from "@/shared/presentation/copy/essay.ts";
import { paragraphPath } from "@/shared/presentation/essays/essay-path.ts";
import { BackLink } from "@/shared/presentation/ui/back-link.tsx";
import { Alert } from "@/shared/presentation/ui/form-message.tsx";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";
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
    <aside className="wrap-anywhere grid min-w-0 content-start gap-2 rounded-control border border-line bg-background p-3">
      <Alert>{COPY.conflict}</Alert>
      <Heading as="h3">{COPY.savedText}</Heading>
      <p className="text-muted text-sm">
        {COPY.savedBy(conflict.savedBy ?? COPY.unknownWriter)}
        <time dateTime={time.toISOString()}>
          {time.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
        </time>
      </p>
      <p className="whitespace-pre-wrap font-heading text-lg">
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
  const {
    previous,
    next,
    before,
    after,
    beforeLabel,
    afterLabel,
    contextMode,
    contextOpen,
    setContextOpen,
    selectContext,
  } = useParagraphContext(view, hydrated);
  const saveBeforeNavigation = dirty || conflict !== undefined;
  const move = useCallback(
    (
      direction: "previous" | "next",
      paragraph: ParagraphView | undefined,
    ): void => {
      if (paragraph !== undefined) {
        if (saveBeforeNavigation) {
          save({ destination: { kind: direction } });
        } else {
          open(paragraph.id);
        }
      }
    },
    [open, save, saveBeforeNavigation],
  );

  const openContext = useCallback(
    (paragraph: ParagraphView): void => {
      if (saveBeforeNavigation) {
        save({
          destination: {
            kind: "route",
            href: paragraphPath(address, { id: paragraph.id }),
          },
        });
      } else {
        open(paragraph.id);
      }
    },
    [address, open, save, saveBeforeNavigation],
  );

  const saveHere = useCallback((): void => {
    save();
  }, [save]);
  const join = useCallback((): void => {
    save({ join: true });
  }, [save]);
  const movePrevious = useCallback((): void => {
    move("previous", previous);
  }, [move, previous]);
  const moveNext = useCallback((): void => {
    move("next", next);
  }, [move, next]);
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
        <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 whitespace-nowrap font-heading text-muted tabular-nums">
          <span>{COPY.paragraphPlace(index + 1, total)}</span>
          <Button disabled={!canSave} onClick={saveHere}>
            {COPY.save}
          </Button>
        </div>
      </header>
      <div className="flex items-center justify-between gap-2">
        <Heading className="wrap-anywhere">{view.section ?? COPY.root}</Heading>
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
