"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type JSX, type MouseEvent, useRef, useState } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert, Notice } from "@/components/base/form-message.tsx";
import { QuickAddForm } from "@/components/features/quick-add/quick-add-form.tsx";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import type {
  QuickAddGrimoire,
  QuickAddGrimoires,
  QuickAddRequest,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { useGrimoireAction } from "@/hooks/features/grimoires/use-grimoire-action.ts";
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

// What loading the grimoires came to.
type QuickAddState =
  | { readonly kind: "closed" }
  | { readonly kind: "loading" }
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
// panel's button, or to Quick Add in a docked panel.
function QuickAdd({
  loadAction,
  saveAction,
}: {
  readonly loadAction: () => Promise<ActionResult<QuickAddGrimoires>>;
  readonly saveAction: (
    request: QuickAddRequest,
  ) => Promise<ActionResult<SavedPassageChange>>;
}): JSX.Element {
  const pathname = usePathname();
  const [state, setState] = useState<QuickAddState>({ kind: "closed" });
  const [open, setOpen] = useState(false);
  const { run, busy } = useGrimoireAction(saveAction, QUICK_ADD_COPY.failed);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  function openDialog(event: MouseEvent<HTMLButtonElement>): void {
    const item = event.currentTarget;
    const drawer = item.closest("dialog");
    function show(result: QuickAddState): void {
      // Closing the drawer while the grimoires load leaves Quick Add shut.
      if (drawer !== null && !drawer.open) {
        setState({ kind: "closed" });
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
      setState(result);
      setOpen(true);
    }
    async function load(): Promise<void> {
      const loaded = await answer(loadAction, QUICK_ADD_COPY.loadFailed, () => {
        setState({ kind: "closed" });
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
    setState({ kind: "loading" });
    reportAsyncEventFailure(load());
  }
  function restoreFocus(): HTMLElement | true {
    return returnFocusRef.current ?? true;
  }
  // The state stays, so the dialog keeps its content through its closing
  // animation.
  function closeDialog(): void {
    setOpen(false);
  }
  // Quick Add needs a grimoire with a passage to add to.
  let content: JSX.Element | undefined;
  if (state.kind === "failed") {
    content = <Alert>{state.message}</Alert>;
  } else if (state.kind === "ready" && state.grimoires.length === 0) {
    content = (
      <Notice>
        {QUICK_ADD_COPY.noGrimoires}{" "}
        <Link href={GRIMOIRES_PATH} onClick={closeDialog}>
          {QUICK_ADD_COPY.noGrimoiresLink}
        </Link>
      </Notice>
    );
  } else if (
    state.kind === "ready" &&
    state.grimoires.every(({ passages }) => passages.length === 0)
  ) {
    content = <Notice>{QUICK_ADD_COPY.noPassages}</Notice>;
  } else if (state.kind === "ready") {
    content = (
      <QuickAddForm
        grimoires={state.grimoires}
        grimoireId={state.grimoireId}
        run={run}
        busy={busy}
      />
    );
  }

  return (
    <>
      <Button
        busy={state.kind === "loading"}
        className="w-full justify-start"
        onClick={openDialog}
        icon="plus"
      >
        {QUICK_ADD_COPY.panelItem}
      </Button>
      <FormDialog
        title={QUICK_ADD_COPY.heading}
        closeLabel={QUICK_ADD_COPY.close}
        closeDisabled={busy}
        description={QUICK_ADD_COPY.intro}
        open={open}
        onOpenChange={closeDialog}
        initialFocus={textField}
        finalFocus={restoreFocus}
      >
        {content}
      </FormDialog>
    </>
  );
}

export { QuickAdd };
