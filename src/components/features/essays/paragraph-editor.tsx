"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, type RefObject, useRef } from "react";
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
  const t = useTranslations();
  return (
    <div className="flex items-center justify-between gap-2">
      <Heading className="wrap-anywhere">
        {section ?? t("essay.noSection")}
      </Heading>
      {current !== undefined && (
        <Button
          ref={moveRef}
          className="shrink-0 whitespace-nowrap"
          variant="link"
          disabled={busy}
          onClick={onOpenMove}
          icon="section"
        >
          {t("essay.moveTo")}
        </Button>
      )}
    </div>
  );
}

function CitationDialog({
  editor,
  collections,
}: {
  readonly editor: ReturnType<typeof useParagraphDraft>["citationEditor"];
  readonly collections: ParagraphEditorView["collections"];
}): JSX.Element | undefined {
  const t = useTranslations();
  const { citationSheet, activeCitation } = editor;
  const fieldRef = useRef<HTMLInputElement>(null);
  if (citationSheet === undefined) {
    return undefined;
  }
  return (
    <CitationSheet
      title={
        citationSheet.kind === "picker"
          ? t("essay.citationPicker")
          : t("essay.citation")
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

function ParagraphProblem({
  problem,
  removed,
  target,
  children,
}: {
  readonly problem: string | undefined;
  readonly removed: boolean;
  readonly target: ParagraphTarget;
  readonly children: ReactNode;
}): JSX.Element | undefined {
  const t = useTranslations();
  if (removed) {
    return (
      <>
        <Alert>{problem ?? paragraphGone(t, target)}</Alert>
        {children}
      </>
    );
  }
  return problem === undefined ? undefined : <Alert>{problem}</Alert>;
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
  readonly removed?: boolean;
}): JSX.Element {
  const t = useTranslations();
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
      <div className="flex items-center justify-between gap-2 font-heading whitespace-nowrap text-muted tabular-nums">
        <span>
          {t("essay.paragraphPlace", { place: index + 1, count: total })}
        </span>
        <Button
          busy={busy && conflict === undefined}
          disabled={!canSave}
          onClick={saveHere}
        >
          {t("essay.save")}
        </Button>
      </div>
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
      >
        {/* The header stops linking to the essay when the paragraph is gone. */}
        <BackLink
          href={essayPath(address)}
          aria-label={t("essay.backToEssay", { title })}
        >
          {title}
        </BackLink>
      </ParagraphProblem>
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
          {t("essay.join")}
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
