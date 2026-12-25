import { unstable_rethrow, useRouter } from "next/navigation";
import {
  type TransitionStartFunction,
  useCallback,
  useRef,
  useState,
  useTransition,
} from "react";
import { saveParagraphAction } from "@/actions/features/essays/essay-actions.ts";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type {
  ParagraphConflict,
  ParagraphEditorView,
  ParagraphResult,
  ParagraphTarget,
  ParagraphWrite,
} from "@/domain/features/essays/paragraph.ts";
import {
  type LeaveTarget,
  useDraftNavigation,
} from "@/hooks/features/essays/use-draft-navigation.ts";
import {
  type ParagraphCitations,
  useParagraphCitations,
} from "@/hooks/features/essays/use-paragraph-citations.ts";
import { useParagraphViewport } from "@/hooks/features/essays/use-paragraph-viewport.ts";
import { noteSavedWords } from "@/hooks/features/essays/use-saved-words.ts";
import { useFocusReturn } from "@/hooks/shared/use-focus-return.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import type { useNotification } from "@/hooks/shared/use-notification.ts";
import { essayPath, paragraphPath } from "@/util/features/essays/essay-path.ts";

type Destination = LeaveTarget | { readonly kind: "previous" | "next" };

interface SaveIntent {
  readonly join?: boolean;
  readonly destination?: Destination | undefined;
}

// What the page says when the server refuses to save the paragraph, besides
// what paragraphGone says.
const SAVE_PROBLEMS: Readonly<
  Record<
    Exclude<ParagraphResult["kind"], "saved" | "conflict" | "missing">,
    string
  >
> = {
  invalid: COPY.paragraphLength,
  "reference-unavailable": COPY.referenceUnavailable,
};

// Says what a target no longer has: the paragraph, or the place for a new one.
function paragraphGone(target: ParagraphTarget): string {
  return "id" in target
    ? COPY.paragraphUnavailable
    : COPY.paragraphPlaceUnavailable;
}

interface ParagraphDraft {
  readonly back: ReturnType<typeof essayPath>;
  readonly draft: string;
  readonly dirty: boolean;
  readonly saved: ParagraphEditorView["current"];
  readonly busy: boolean;
  readonly startSave: TransitionStartFunction;
  readonly conflict: ParagraphConflict | undefined;
  readonly problem: string | undefined;
  readonly hydrated: boolean;
  readonly edit: (text: string) => void;
  readonly open: (id: NodeId) => void;
  readonly save: (request?: SaveIntent, version?: number) => void;
  readonly overwrite: () => void;
  readonly acceptSaved: () => void;
  readonly leaving: LeaveTarget | undefined;
  readonly dismissLeave: () => void;
  readonly restoreLeaveFocus: () => boolean;
  readonly saveAndLeave: () => void;
  readonly discardAndLeave: () => void;
  readonly citationEditor: ParagraphCitations;
}

type ExistingWrite = Extract<ParagraphWrite, { id: NodeId }>;

// What to save, or nothing when the paragraph to change is gone. A new
// paragraph has an id once its first save lands.
function paragraphWrite(
  target: ParagraphTarget,
  id: NodeId | undefined,
  version: number | undefined,
  { join, ...prose }: Pick<ExistingWrite, "text" | "join" | "citations">,
): ParagraphWrite | undefined {
  if (id !== undefined && version !== undefined) {
    return { ...prose, id, version, join };
  }
  return "id" in target ? undefined : { ...prose, place: target.place };
}

function useParagraphDraft(
  address: EssayAddress,
  target: ParagraphTarget,
  view: ParagraphEditorView,
  show: ReturnType<typeof useNotification>,
): ParagraphDraft {
  const router = useRouter();
  const back = essayPath(address);
  const [saved, setSaved] = useState(view.current);
  const [draft, setDraft] = useState(view.current?.text ?? "");
  const [conflict, setConflict] = useState<ParagraphConflict | undefined>(
    undefined,
  );
  const [leaving, setLeaving] = useState<LeaveTarget | undefined>(undefined);
  const [problem, setProblem] = useState<string>();
  const [busy, startSave] = useTransition();
  const returnFocusTo = useFocusReturn(!busy);
  const clickedRef = useRef<HTMLElement | null>(null);
  const intentRef = useRef<SaveIntent>({});
  const hydrated = useIsHydrated();
  const citationEditor = useParagraphCitations({
    draft,
    onText: setDraft,
    originals: saved?.citations ?? [],
  });
  const { fieldRef, citationChanges, clearCitations } = citationEditor;
  const hasUnsavedChanges =
    draft !== (saved?.text ?? "") || citationChanges.length > 0;
  function takeSaved(current: ParagraphEditorView["current"]): void {
    setSaved(current);
    clearCitations();
    setDraft(current?.text ?? "");
    setConflict(undefined);
    setProblem(undefined);
  }
  // A refresh may bring text that someone else saved.
  if (
    view.current !== undefined &&
    view.current.id === saved?.id &&
    view.current.version > saved.version &&
    !hasUnsavedChanges
  ) {
    takeSaved(view.current);
  }
  useParagraphViewport();

  const askToLeave = useCallback((destination: LeaveTarget): void => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      clickedRef.current = active;
    }
    setLeaving(destination);
  }, []);
  const traverse = useDraftNavigation(hasUnsavedChanges, askToLeave);

  const go = useCallback(
    (destination: LeaveTarget): void => {
      if (destination.kind === "history") {
        traverse(destination.delta);
      } else {
        // The text stays read-only until the next page shows.
        startSave(() => {
          router.push(destination.href);
        });
      }
    },
    [router, traverse],
  );

  const open = useCallback(
    (id: NodeId): void => {
      go({ kind: "route", href: paragraphPath(address, { id }) });
    },
    [address, go],
  );

  function refuse(text: string): void {
    setProblem(text);
    returnFocusTo(fieldRef);
  }

  function save(request: SaveIntent = {}, version?: number): void {
    if (busy) {
      return;
    }
    intentRef.current = request;
    setLeaving(undefined);
    setProblem(undefined);
    show(undefined);
    startSave(async () => {
      const change = paragraphWrite(
        target,
        saved?.id,
        version ?? saved?.version,
        {
          text: draft,
          join: request.join,
          citations: citationChanges,
        },
      );
      if (change === undefined) {
        refuse(paragraphGone(target));
        return;
      }
      let result: Awaited<ReturnType<typeof saveParagraphAction>>;
      try {
        result = await saveParagraphAction({ ...address, change });
      } catch (error) {
        unstable_rethrow(error);
        refuse(COPY.paragraphFailed);
        return;
      }
      if (result.kind === "conflict") {
        setConflict(result);
        return;
      }
      if (result.kind === "problem") {
        refuse(result.text ?? COPY.paragraphFailed);
        return;
      }
      if (result.kind === "missing") {
        refuse(paragraphGone(target));
        return;
      }
      if (result.kind !== "saved") {
        refuse(SAVE_PROBLEMS[result.kind]);
        return;
      }

      takeSaved(result.current);
      show(COPY.paragraphSaved);
      noteSavedWords();
      const { destination } = request;
      if (destination?.kind === "previous" || destination?.kind === "next") {
        const id =
          destination.kind === "previous" ? result.previous : result.next;
        if (id !== undefined) {
          open(id);
          return;
        }
      } else if (
        destination?.kind === "route" ||
        destination?.kind === "history"
      ) {
        go(destination);
        return;
      }
      if (result.current === undefined) {
        router.replace(back);
      } else if (saved?.id === result.current.id) {
        fieldRef.current?.focus();
      } else {
        router.replace(paragraphPath(address, { id: result.current.id }));
      }
    });
  }

  function acceptSaved(): void {
    if (conflict === undefined) {
      return;
    }
    if (conflict.latest === undefined) {
      setConflict(undefined);
      setProblem(undefined);
      startSave(() => {
        router.replace(back);
      });
      return;
    }
    takeSaved(conflict.latest);
    router.refresh();
    fieldRef.current?.focus();
  }

  function overwrite(): void {
    if (conflict !== undefined) {
      save(intentRef.current, conflict.version);
    }
  }
  function dismissLeave(): void {
    setLeaving(undefined);
  }
  const restoreLeaveFocus = useCallback((): boolean => {
    (clickedRef.current ?? fieldRef.current)?.focus();
    return false;
  }, [fieldRef]);
  function saveAndLeave(): void {
    save({ destination: leaving });
  }
  function discardAndLeave(): void {
    if (leaving !== undefined) {
      setLeaving(undefined);
      takeSaved(conflict?.latest ?? saved);
      go(leaving);
    }
  }

  return {
    back,
    draft,
    dirty: hasUnsavedChanges,
    saved,
    busy,
    startSave,
    conflict,
    problem,
    hydrated,
    edit: setDraft,
    open,
    save,
    overwrite,
    acceptSaved,
    leaving,
    dismissLeave,
    restoreLeaveFocus,
    saveAndLeave,
    discardAndLeave,
    citationEditor,
  };
}

export type { ParagraphDraft };
export { paragraphGone, useParagraphDraft };
