"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type ComponentProps,
  type JSX,
  type MouseEvent,
  useRef,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert, Notice } from "@/components/base/form-message.tsx";
import { QuickAddForm } from "@/components/features/quick-add/quick-add-form.tsx";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import type {
  QuickAddGrimoire,
  QuickAddGrimoires,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { answer } from "@/hooks/shared/answer.ts";

const GRIMOIRE_PATH = /^\/grimoires\/(?<grimoireId>[^/]+)$/u;

// The grimoire Quick Add adds to: the grimoire whose page is open, if it is one
// of the offered grimoires, or else the newest.
function chosenGrimoire(
  grimoires: readonly QuickAddGrimoire[],
  pathname: string,
): string {
  const { grimoireId } = GRIMOIRE_PATH.exec(pathname)?.groups ?? {};
  if (
    grimoires.some((grimoire) => grimoire.id === grimoireId) &&
    grimoireId !== undefined
  ) {
    return grimoireId;
  }
  return grimoires[0]?.id ?? "";
}

// Focus opens on the text to add. A dialog with nothing to fill in opens as
// other dialogs do, on its first control.
function textField(popup: HTMLElement): HTMLElement | true {
  return popup.querySelector<HTMLElement>("[name=text]") ?? true;
}

type QuickAddReply =
  | {
      readonly kind: "ready";
      readonly grimoires: readonly QuickAddGrimoire[];
      readonly grimoireId: string;
    }
  | { readonly kind: "failed"; readonly message: string };

// The site panel's Quick Add item and its dialog. Choosing the item loads the
// user's active grimoires while the item shows it is busy, then closes the
// panel's drawer and opens a modal dialog, whole, with a choice of those
// grimoires and the text to add. Saving clears the text and keeps the grimoire
// chosen, ready for the next one. Closing the dialog returns focus to the
// panel's button, or to Quick Add in a docked panel. Saving makes no model
// request.
function QuickAdd({
  loadAction,
  saveAction,
}: {
  readonly loadAction: () => Promise<ActionResult<QuickAddGrimoires>>;
  readonly saveAction: ComponentProps<typeof QuickAddForm>["saveAction"];
}): JSX.Element {
  const pathname = usePathname();
  const [state, setState] = useState<
    "closed" | "loading" | (QuickAddReply & { readonly open: boolean })
  >("closed");
  const isLoading = state === "loading";
  const [isSaving, setIsSaving] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  function openDialog(event: MouseEvent<HTMLButtonElement>): void {
    if (isLoading) {
      return;
    }
    const item = event.currentTarget;
    const drawer = item.closest("dialog");
    function show(result: QuickAddReply): void {
      // Closing the drawer while the grimoires load leaves Quick Add shut.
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
    async function load(): Promise<void> {
      const loaded = await answer(loadAction, QUICK_ADD_COPY.loadFailed, () => {
        setState("closed");
      });
      if (loaded.kind === "problem") {
        show({ kind: "failed", message: loaded.text });
        return;
      }
      const { grimoires } = loaded;
      show({
        kind: "ready",
        grimoires,
        grimoireId: chosenGrimoire(grimoires, pathname),
      });
    }
    setState("loading");
    reportAsyncEventFailure(load());
  }
  function restoreFocus(): HTMLElement | true {
    return returnFocusRef.current ?? true;
  }
  function closeDialog(): void {
    // Keep the dialog's content through its closing animation.
    if (typeof state === "object") {
      setState({ ...state, open: false });
    }
  }
  const ready = typeof state === "object" && state.kind === "ready" && state;
  // Quick Add needs a grimoire with a passage to add to.
  let grimoires = 0;
  let passages = 0;
  if (ready) {
    grimoires = ready.grimoires.length;
    passages = ready.grimoires.reduce(
      (count, grimoire) => count + grimoire.passages.length,
      0,
    );
  }

  return (
    <>
      <Button
        aria-disabled={isLoading}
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
        closeDisabled={isSaving}
        description={QUICK_ADD_COPY.intro}
        trigger={null}
        open={typeof state === "object" && state.open}
        onOpenChange={closeDialog}
        initialFocus={textField}
        finalFocus={restoreFocus}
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
            grimoireId={ready.grimoireId}
            grimoires={ready.grimoires}
            saveAction={saveAction}
            onBusy={setIsSaving}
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
