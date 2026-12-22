import { useRouter } from "next/navigation";
import {
  type TransitionStartFunction,
  useCallback,
  useRef,
  useState,
  useTransition,
} from "react";
import { saveParagraphAction } from "@/actions/essays/essay-actions.ts";
import {
  type LeaveTarget,
  useDraftNavigation,
} from "@/client/hooks/use-draft-navigation.ts";
import { useHydrated } from "@/client/hooks/use-hydrated.ts";
import type { useNotification } from "@/client/hooks/use-notification.ts";
import {
  type ParagraphCitations,
  useParagraphCitations,
} from "@/client/hooks/use-paragraph-citations.ts";
import { useParagraphViewport } from "@/client/hooks/use-paragraph-viewport.ts";
import { noteSavedWords } from "@/client/hooks/use-saved-words.ts";
import type { EssayAddress } from "@/shared/domain/essays/essay-address.ts";
import type { NodeId } from "@/shared/domain/essays/outline.ts";
import type {
  ParagraphConflict,
  ParagraphEditorView,
  ParagraphTarget,
  ParagraphWrite,
} from "@/shared/domain/essays/paragraph.ts";
import { ESSAY_COPY as COPY } from "@/shared/presentation/copy/essay.ts";
import {
  essayPath,
  paragraphPath,
} from "@/shared/presentation/essays/essay-path.ts";

type Destination = LeaveTarget | { readonly kind: "previous" | "next" };

interface SaveIntent {
  readonly join?: boolean;
  readonly destination?: Destination | undefined;
}

interface ParagraphDraft
  extends Pick<
    ParagraphCitations,
    | "fieldRef"
    | "citations"
    | "activeMarker"
    | "openPicker"
    | "openCitation"
    | "rememberCaret"
    | "citationSheet"
    | "activeCitation"
    | "closeCitation"
    | "restoreCitationFocus"
    | "selectReference"
    | "editCitation"
    | "removeCitation"
    | "replaceCitation"
  > {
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
  readonly dismissLeave: (shown: boolean) => void;
  readonly restoreLeaveFocus: () => boolean;
  readonly saveAndLeave: () => void;
  readonly discardAndLeave: () => void;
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
  const hydrated = useHydrated();
  const edit = useCallback((text: string): void => {
    bypassRef.current = false;
    setDraft(text);
  }, []);
  const {
    fieldRef,
    citationChanges,
    citations,
    activeMarker,
    openPicker,
    openCitation,
    rememberCaret,
    clearCitations,
    citationSheet,
    activeCitation,
    closeCitation,
    restoreCitationFocus,
    selectReference,
    editCitation,
    removeCitation,
    replaceCitation,
  } = useParagraphCitations({
    draft,
    edit,
    originals: saved?.citations ?? [],
  });
  const dirty = draft !== (saved?.text ?? "") || citationChanges.length > 0;
  useParagraphViewport();

  const askToLeave = useCallback((destination: LeaveTarget): void => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      clickedRef.current = active;
    }
    setLeaving(destination);
  }, []);
  useDraftNavigation(dirty, bypassRef, askToLeave);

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
          if ("id" in target) {
            if (version === undefined) {
              setProblem(COPY.unavailable);
              return;
            }
            change = { ...prose, id: target.id, version };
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
          let message: string = COPY.unavailable;
          if (result.kind === "invalid") {
            message = COPY.paragraphLength;
          } else if (result.kind === "reference-unavailable") {
            message = COPY.referenceUnavailable;
          }
          setProblem(message);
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
  const dismissLeave = useCallback((shown: boolean): void => {
    if (!shown) {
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
      go(leaving);
    }
  }, [go, leaving]);

  return {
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
  };
}

export type { ParagraphDraft };
export { useParagraphDraft };
