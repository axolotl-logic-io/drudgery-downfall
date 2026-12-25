"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { type JSX, type MouseEvent, useRef, useState } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert, Notice } from "@/components/base/form-message.tsx";
import { QuickAddForm } from "@/components/features/quick-add/quick-add-form.tsx";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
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

function textField(popup: HTMLElement): HTMLElement | true {
  return popup.querySelector<HTMLElement>("[name=text]") ?? true;
}

type QuickAddState =
  | { readonly kind: "closed" }
  | { readonly kind: "loading" }
  | {
      readonly kind: "ready";
      readonly grimoires: readonly QuickAddGrimoire[];
      readonly grimoireId: string;
    }
  | { readonly kind: "failed"; readonly message: string };

function QuickAdd({
  loadAction,
  saveAction,
}: {
  readonly loadAction: () => Promise<ActionResult<QuickAddGrimoires>>;
  readonly saveAction: (
    request: QuickAddRequest,
  ) => Promise<ActionResult<SavedPassageChange>>;
}): JSX.Element {
  const t = useTranslations();
  const pathname = usePathname();
  const [state, setState] = useState<QuickAddState>({ kind: "closed" });
  const [open, setOpen] = useState(false);
  const { run, busy } = useGrimoireAction(saveAction, t("quickAdd.failed"));
  const returnFocusRef = useRef<HTMLElement | null>(null);

  function openDialog(event: MouseEvent<HTMLButtonElement>): void {
    const item = event.currentTarget;
    const drawer = item.closest("dialog");
    function show(result: QuickAddState): void {
      if (drawer !== null && !drawer.open) {
        setState({ kind: "closed" });
        return;
      }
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
      const loaded = await answer(loadAction, t("quickAdd.loadFailed"), () => {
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
  function closeDialog(): void {
    setOpen(false);
  }
  let content: JSX.Element | undefined;
  if (state.kind === "failed") {
    content = <Alert>{state.message}</Alert>;
  } else if (state.kind === "ready" && state.grimoires.length === 0) {
    content = (
      <Notice>
        {t("quickAdd.noGrimoires", {
          page: t("grimoiresPage.name"),
          button: t("newGrimoire.open"),
        })}{" "}
        <Link href={GRIMOIRES_PATH} onClick={closeDialog}>
          {t("quickAdd.noGrimoiresLink", { page: t("grimoiresPage.name") })}
        </Link>
      </Notice>
    );
  } else if (
    state.kind === "ready" &&
    state.grimoires.every(({ passages }) => passages.length === 0)
  ) {
    content = (
      <Notice>
        {t("quickAdd.noPassages", {
          tasks: t("passages.kinds.task"),
          tallies: t("passages.kinds.tally"),
          button: t("grimoireOverview.allPassages.newPassage"),
        })}
      </Notice>
    );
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
        {t("quickAdd.panelItem")}
      </Button>
      <FormDialog
        title={t("quickAdd.heading")}
        closeLabel={t("quickAdd.close")}
        closeDisabled={busy}
        description={t("quickAdd.intro")}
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
