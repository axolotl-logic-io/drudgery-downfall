"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type ComponentProps,
  type JSX,
  type MouseEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert, Notice } from "@/components/base/form-message.tsx";
import { QuickAddForm } from "@/components/features/quick-add/quick-add-form.tsx";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import type { QuickAddGrimoire } from "@/domain/features/passages/quick-add.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";

const GRIMOIRE_PATH = /^\/grimoires\/(?<grimoireId>[^/]+)$/u;

// The quest Quick Add adds to: the quest whose page is open, if it is
// one of the offered quests, or else the newest.
function chosenGrimoire(
  quests: readonly QuickAddGrimoire[],
  pathname: string,
): string {
  const { grimoireId } = GRIMOIRE_PATH.exec(pathname)?.groups ?? {};
  if (
    quests.some((quest) => quest.id === grimoireId) &&
    grimoireId !== undefined
  ) {
    return grimoireId;
  }
  return quests[0]?.id ?? "";
}

type QuickAddReply =
  | {
      readonly kind: "ready";
      readonly quests: readonly QuickAddGrimoire[];
      readonly questId: string;
    }
  | { readonly kind: "failed"; readonly message: string };

// The site panel's Quick Add item and its dialog. Choosing the item loads the
// user's Active quests while the item shows it is busy, then closes the
// panel's drawer and opens a modal dialog, whole, with a choice of those
// quests and the text to add. Saving clears the text and keeps the quest
// chosen, ready for the next one. Closing the dialog returns focus to the
// panel's button, or to Quick Add in a docked panel. Saving makes no model
// request.
function QuickAdd({
  loadAction,
  saveAction,
}: {
  readonly loadAction: () => Promise<readonly QuickAddGrimoire[]>;
  readonly saveAction: ComponentProps<typeof QuickAddForm>["saveAction"];
}): JSX.Element {
  const pathname = usePathname();
  const [state, setState] = useState<
    "closed" | "loading" | (QuickAddReply & { readonly open: boolean })
  >("closed");
  const isLoading = state === "loading";
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const openDialog = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      if (isLoading) {
        return;
      }
      const item = event.currentTarget;
      const drawer = item.closest("dialog");
      function show(result: QuickAddReply): void {
        // Closing the drawer while the quests load leaves Quick Add shut.
        if (drawer !== null && !drawer.open) {
          setState("closed");
          return;
        }
        // The site panel (site-panel.tsx) is modal as a drawer over the page.
        // Closing the drawer gives focus back to its button, where closing
        // this dialog returns it. A docked panel stays open, and focus
        // returns to Quick Add, which a click doesn't focus in Safari.
        returnFocusRef.current = item;
        if (drawer?.matches(":modal") === true) {
          drawer.close();
          returnFocusRef.current = document.querySelector(
            `button[aria-controls="${CSS.escape(drawer.id)}"][data-opened]`,
          );
        }
        setState({ ...result, open: true });
      }
      setState("loading");
      loadAction()
        .then((quests) => {
          show({
            kind: "ready",
            quests,
            questId: chosenGrimoire(quests, pathname),
          });
        })
        .catch(() => {
          show({
            kind: "failed",
            message: QUICK_ADD_COPY.failed,
          });
        });
    },
    [loadAction, isLoading, pathname],
  );
  const restoreFocus = useCallback(
    (): HTMLElement | true => returnFocusRef.current ?? true,
    [],
  );
  const closeDialog = useCallback((): void => {
    // Keep the dialog's content through its closing animation.
    if (typeof state === "object") {
      setState({ ...state, open: false });
    }
  }, [state]);
  const ready = typeof state === "object" && state.kind === "ready" && state;
  // Quick Add needs a grimoire with a passage to add to.
  let grimoires = 0;
  let passages = 0;
  if (ready) {
    grimoires = ready.quests.length;
    passages = ready.quests.reduce(
      (count, quest) => count + quest.passages.length,
      0,
    );
  }

  return (
    <>
      <Button
        busy={isLoading}
        className="w-full justify-start"
        onClick={openDialog}
        icon="plus"
      >
        {QUICK_ADD_COPY.panelItem}
      </Button>
      <FormDialog
        title={QUICK_ADD_COPY.heading}
        closeLabel={QUICK_ADD_COPY.close}
        description={QUICK_ADD_COPY.intro}
        trigger={null}
        open={typeof state === "object" && state.open}
        onOpenChange={closeDialog}
        onCloseAutoFocus={restoreFocus}
      >
        {ready && grimoires === 0 && (
          <Notice>
            {QUICK_ADD_COPY.noGrimoires}{" "}
            <Link href={GRIMOIRES_PATH} onClick={closeDialog}>
              {QUICK_ADD_COPY.noGrimoiresLink}
            </Link>
          </Notice>
        )}
        {grimoires > 0 && passages === 0 && (
          <Notice>{QUICK_ADD_COPY.noPassages}</Notice>
        )}
        {ready && passages > 0 && (
          <QuickAddForm
            questId={ready.questId}
            quests={ready.quests}
            saveAction={saveAction}
          />
        )}
        {typeof state === "object" && state.kind === "failed" && (
          <Alert>{state.message}</Alert>
        )}
      </FormDialog>
    </>
  );
}

export { QuickAdd };
