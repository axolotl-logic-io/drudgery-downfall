import { useRouter } from "next/navigation";
import {
  type TransitionStartFunction,
  useCallback,
  useLayoutEffect,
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
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import type { useNotification } from "@/hooks/shared/use-notification.ts";
import { essayPath, paragraphPath } from "@/util/features/essays/essay-path.ts";

type Destination = LeaveTarget | { readonly kind: "previous" | "next" };

interface SaveIntent {
  readonly join?: boolean;
  readonly destination?: Destination | undefined;
}

// What the page says when the server refuses to save the paragraph.
const SAVE_PROBLEMS: Readonly<
  Record<Exclude<ParagraphResult["kind"], "saved" | "conflict">, string>
> = {
  unavailable: COPY.unavailable,
  invalid: COPY.paragraphLength,
  "reference-unavailable": COPY.referenceUnavailable,
};

interface ParagraphDraft {
  readonly back: ReturnType<typeof essayPath>;
  readonly draft: string;
  readonly dirty: boolean;
  readonly saved: ParagraphEditorView["current"];
  readonly busy: boolean;
  readonly startSave: TransitionStartFunction;
  readonly conflict: ParagraphConflict | undefined;
  readonly problem: string;
  readonly hydrated: boolean;
  readonly edit: (text: string) => void;
  readonly open: (id: NodeId) => void;
  readonly save: (request?: SaveIntent, version?: number) => void;
  readonly overwrite: () => void;
  readonly acceptSaved: () => void;
  readonly leaving: LeaveTarget | undefined;
  readonly dismissLeave: (isOpen: boolean) => void;
  readonly restoreLeaveFocus: () => boolean;
  readonly saveAndLeave: () => void;
  readonly discardAndLeave: () => void;
  readonly citationEditor: ParagraphCitations;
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
  const [problem, setProblem] = useState("");
  const [busy, startSave] = useTransition();
  const clickedRef = useRef<HTMLElement | null>(null);
  const bypassRef = useRef(false);
  const intentRef = useRef<SaveIntent>({});
  // Next.js keeps this page while another shows. Coming back guards the
  // draft again.
  useLayoutEffect(() => {
    bypassRef.current = false;
  }, []);
  const hydrated = useIsHydrated();
  const edit = useCallback((text: string): void => {
    bypassRef.current = false;
    setDraft(text);
  }, []);
  const citationEditor = useParagraphCitations({
    draft,
    edit,
    originals: saved?.citations ?? [],
  });
  const { fieldRef, citationChanges, clearCitations } = citationEditor;
  const hasUnsavedChanges =
    draft !== (saved?.text ?? "") || citationChanges.length > 0;
  useParagraphViewport();

  const askToLeave = useCallback((destination: LeaveTarget): void => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      clickedRef.current = active;
    }
    setLeaving(destination);
  }, []);
  useDraftNavigation(hasUnsavedChanges, bypassRef, askToLeave);

  const go = useCallback(
    (destination: LeaveTarget): void => {
      bypassRef.current = true;
      if (destination.kind === "history") {
        globalThis.history.go(destination.delta);
      } else {
        router.push(destination.href);
      }
    },
    [router],
  );

  const open = useCallback(
    (id: NodeId): void => {
      go({ kind: "route", href: paragraphPath(address, { id }) });
    },
    [address, go],
  );

  const save = useCallback(
    (request: SaveIntent = {}, version = saved?.version): void => {
      if (busy) {
        return;
      }
      intentRef.current = request;
      setLeaving(undefined);
      setProblem("");
      show(undefined);
      startSave(async () => {
        let result: Awaited<ReturnType<typeof saveParagraphAction>>;
        try {
          const prose = {
            text: draft,
            join: request.join,
            citations: citationChanges,
          };
          let change: ParagraphWrite;
          // A new paragraph has an id once its first save lands.
          if (saved !== undefined && version !== undefined) {
            change = { ...prose, id: saved.id, version };
          } else if ("id" in target) {
            setProblem(COPY.unavailable);
            return;
          } else {
            change = { ...prose, after: target.after, inside: target.inside };
          }
          result = await saveParagraphAction({ ...address, change });
        } catch {
          setProblem(COPY.failed);
          return;
        }
        if (result.kind === "conflict") {
          setConflict(result);
          return;
        }
        if (result.kind !== "saved") {
          setProblem(SAVE_PROBLEMS[result.kind]);
          return;
        }

        setConflict(undefined);
        setSaved(result.current);
        clearCitations();
        setDraft(result.current?.text ?? "");
        show(COPY.paragraphSaved);
        noteSavedWords();
        const { destination } = request;
        if (destination?.kind === "previous" || destination?.kind === "next") {
          let id = result.next;
          if (destination.kind === "previous") {
            id = result.previous;
          }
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
          bypassRef.current = true;
          router.replace(back);
        } else if (saved?.id === result.current.id) {
          fieldRef.current?.focus();
        } else {
          bypassRef.current = true;
          router.replace(paragraphPath(address, { id: result.current.id }));
        }
      });
    },
    [
      address,
      back,
      busy,
      citationChanges,
      clearCitations,
      draft,
      fieldRef,
      go,
      open,
      router,
      saved,
      show,
      target,
    ],
  );

  const acceptSaved = useCallback((): void => {
    if (conflict === undefined) {
      return;
    }
    if (conflict.latest === undefined) {
      bypassRef.current = true;
      router.replace(back);
      return;
    }
    setSaved(conflict.latest);
    clearCitations();
    setDraft(conflict.latest.text);
    setConflict(undefined);
    setProblem("");
    router.refresh();
    fieldRef.current?.focus();
  }, [back, clearCitations, conflict, fieldRef, router]);

  const overwrite = useCallback((): void => {
    if (conflict !== undefined) {
      save(intentRef.current, conflict.version);
    }
  }, [conflict, save]);
  const dismissLeave = useCallback((isOpen: boolean): void => {
    if (!isOpen) {
      setLeaving(undefined);
    }
  }, []);
  const restoreLeaveFocus = useCallback((): boolean => {
    (clickedRef.current ?? fieldRef.current)?.focus();
    return false;
  }, [fieldRef]);
  const saveAndLeave = useCallback((): void => {
    save({ destination: leaving });
  }, [leaving, save]);
  const discardAndLeave = useCallback((): void => {
    if (leaving !== undefined) {
      setLeaving(undefined);
      setDraft(saved?.text ?? "");
      clearCitations();
      go(leaving);
    }
  }, [clearCitations, go, leaving, saved]);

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
    citationEditor,
  };
}

export type { ParagraphDraft };
export { useParagraphDraft };
