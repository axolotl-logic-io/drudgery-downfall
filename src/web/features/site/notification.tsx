"use client";

import { useTranslations } from "next-intl";
import {
  Fragment,
  type JSX,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@/web/base/button.tsx";
import { FormStatus } from "@/web/base/form-message.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { type Mount, MountContext } from "@/web/base/notification-mount.ts";
import {
  NotificationContext,
  type NotificationOptions,
  type Notifications,
  type Publish,
  type StartAction,
} from "@/web/shared/use-notification.ts";
import { usePanelLocation } from "@/web/shared/use-panel-location.ts";

interface Entry extends NotificationOptions {
  readonly number: number;
  readonly owner: string;
  readonly message: ReactNode;
  readonly opener: Element | null;
}

interface Visit {
  readonly id: symbol;
  readonly entry?: Entry;
  readonly target?: HTMLDivElement | undefined;
}

const PAGE_BAR =
  "fixed inset-x-3 bottom-notification-bottom z-(--z-notification) mx-auto max-w-lg max-sm:[:root:has([data-essay-dock])_&]:bottom-paragraph-bottom";
const MODAL_BAR = "mx-auto max-w-lg";
const DIALOG = "[role=dialog], [role=alertdialog], dialog";

function NotificationProvider({ children }: { readonly children: ReactNode }): JSX.Element {
  const t = useTranslations();
  const location = usePanelLocation();
  // The ID can't come from the state below. While a transition holds an update to
  // that state, React starts each render from the old visit. A new ID each time
  // would change `publish`, and effects that depend on it would run without end.
  const id = useMemo(() => Symbol(location), [location]);
  const [visit, setVisit] = useState<Visit>({ id });
  if (visit.id !== id) {
    setVisit({ id });
  }
  const [target, setTarget] = useState<HTMLDivElement>();
  const targetsRef = useRef<readonly HTMLDivElement[]>([]);
  const mount = useCallback<Mount>((element): (() => void) | undefined => {
    if (element === null) {
      return undefined;
    }
    const isInDialog = element.closest("[data-surface=dialog]") !== null;
    targetsRef.current = [...targetsRef.current, element];
    setTarget(element);
    return (): void => {
      const under = targetsRef.current[targetsRef.current.indexOf(element) - 1];
      setVisit((current) => {
        if (current.target !== element) {
          return current;
        }
        // A dialog's problem closes with it. News, such as an Undo, stays open.
        if (isInDialog && current.entry?.error === true) {
          return { id: current.id };
        }
        return { ...current, target: under };
      });
      targetsRef.current = targetsRef.current.filter((item) => item !== element);
      setTarget(targetsRef.current.at(-1));
    };
  }, []);
  const publishedRef = useRef(0);
  const publish = useCallback<Publish>(
    (owner, message, options) => {
      const opener = document.activeElement;
      const origin = targetsRef.current.at(-1);
      publishedRef.current += 1;
      const number = publishedRef.current;
      setVisit((current) => {
        const isEmpty = message === undefined || message === null || message === "";
        if (current.id !== id && (isEmpty || options?.error !== true)) {
          return current;
        }
        if (isEmpty) {
          if (current.entry?.owner === owner) {
            return { id };
          }
          return current;
        }
        const anchor =
          current.entry !== undefined && opener?.closest("[data-notification]")
            ? current.entry.opener
            : opener;
        return {
          ...current,
          entry: { ...options, number, owner, message, opener: anchor },
          target: origin,
        };
      });
    },
    [id],
  );
  const newestActionRef = useRef<symbol>(undefined);
  const startAction = useCallback<StartAction>(() => {
    const action = Symbol("action");
    newestActionRef.current = action;
    // The notification's own action, such as Undo, replaces it with the answer.
    if (!document.activeElement?.closest("[data-notification]")) {
      setVisit((current) => {
        if (current.entry === undefined) {
          return current;
        }
        return { id: current.id };
      });
    }
    return (): boolean => newestActionRef.current === action;
  }, []);
  const notifications = useMemo<Notifications>(
    () => ({ publish, startAction }),
    [publish, startAction],
  );
  let { entry } = visit;
  if (target !== undefined && target !== visit.target) {
    entry = undefined;
  }
  const ref = useRef<HTMLDivElement>(null);
  const [busy, start] = useTransition();
  useLayoutEffect(() => {
    if (entry?.focus === true) {
      ref.current?.focus({ preventScroll: true });
    }
  }, [entry]);
  function close(): void {
    if (entry === undefined) {
      return;
    }
    const bar = ref.current?.parentElement;
    const dialog = bar?.closest<HTMLElement>(DIALOG);
    if (bar?.contains(document.activeElement) === true) {
      const { opener } = entry;
      let focus = dialog ?? document.querySelector<HTMLElement>("main");
      if (
        opener instanceof HTMLElement &&
        opener.isConnected &&
        (dialog === null || dialog === undefined || dialog.contains(opener))
      ) {
        focus = opener;
      }
      focus?.focus({ preventScroll: true });
    }
    setVisit((current) => {
      if (current.entry === entry) {
        return { id: current.id };
      }
      return current;
    });
  }
  function run(): void {
    if (entry?.action !== undefined && !busy) {
      const { action } = entry;
      ref.current?.focus({ preventScroll: true });
      start(async () => {
        await Promise.resolve().then(action.run).catch(globalThis.reportError);
      });
    }
  }

  // The new key makes a screen reader read out the same message again.
  const message = entry && <Fragment key={entry.number}>{entry.message}</Fragment>;
  const position = target === undefined ? PAGE_BAR : MODAL_BAR;
  const bar = (
    <div className={mergeClasses("pointer-events-none", position)} data-notification="">
      <FormStatus
        variant="notification"
        error={entry?.error === true}
        ref={ref}
        tabIndex={-1}
        actions={
          entry !== undefined && (
            <>
              {entry.action !== undefined && (
                <Button aria-disabled={busy} onClick={run} variant="secondary">
                  {entry.action.label}
                </Button>
              )}
              <Button
                variant="icon"
                icon="close"
                label={t("site.closeNotification")}
                onClick={close}
              />
            </>
          )
        }
      >
        {message}
      </FormStatus>
    </div>
  );
  const surface = target === undefined ? bar : createPortal(bar, target);
  return (
    <NotificationContext value={notifications}>
      <MountContext value={mount}>
        {children}
        {surface}
      </MountContext>
    </NotificationContext>
  );
}

export { NotificationProvider };
