"use client";

import {
  type JSX,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/base/button.tsx";
import { FormStatus } from "@/components/base/form-message.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import {
  type Mount,
  MountContext,
} from "@/components/base/notification-mount.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import {
  NotificationContext,
  type NotificationOptions,
  type Publish,
} from "@/hooks/shared/use-notification.ts";
import { usePanelLocation } from "@/hooks/shared/use-panel-location.ts";

interface Entry extends NotificationOptions {
  readonly owner: string;
  readonly message: ReactNode;
  readonly opener: Element | null;
}

interface Visit {
  readonly location: string;
  readonly id: symbol;
  readonly entry?: Entry;
  // The dialog or panel whose bar shows the entry, or undefined for the page's.
  readonly target?: HTMLDivElement | undefined;
}

const PAGE_BAR =
  "fixed inset-x-3 bottom-notification-bottom z-(--z-notification) mx-auto max-w-lg max-sm:[:root:has([data-essay-dock])_&]:bottom-paragraph-bottom";
const MODAL_BAR = "absolute inset-x-0 bottom-0 z-(--z-dock) mx-auto max-w-lg";
const DIALOG = "[role=dialog], [role=alertdialog], dialog";

function NotificationProvider({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  const location = usePanelLocation();
  const [visit, setVisit] = useState<Visit>(() => ({
    location,
    id: Symbol(location),
  }));
  if (visit.location !== location) {
    setVisit({ location, id: Symbol(location) });
  }
  const { id } = visit;
  const [target, setTarget] = useState<HTMLDivElement>();
  const targetsRef = useRef<readonly HTMLDivElement[]>([]);
  const mount = useCallback<Mount>((element): (() => void) | undefined => {
    if (element === null) {
      return undefined;
    }
    targetsRef.current = [...targetsRef.current, element];
    setTarget(element);
    // A message outlives its dialog: it moves to what the dialog opened over.
    return (): void => {
      const under = targetsRef.current[targetsRef.current.indexOf(element) - 1];
      setVisit((current) => {
        if (current.target === element) {
          return { ...current, target: under };
        }
        return current;
      });
      targetsRef.current = targetsRef.current.filter(
        (item) => item !== element,
      );
      setTarget(targetsRef.current.at(-1));
    };
  }, []);
  const publish = useCallback<Publish>(
    (owner, message, options) => {
      const opener = document.activeElement;
      const origin = targetsRef.current.at(-1);
      setVisit((current) => {
        const isEmpty =
          message === undefined || message === null || message === "";
        // After the address changes, only a new problem still shows.
        if (current.id !== id && (isEmpty || options?.error !== true)) {
          return current;
        }
        if (isEmpty) {
          if (current.entry?.owner === owner) {
            return { id, location: current.location };
          }
          return current;
        }
        const anchor =
          current.entry?.owner === owner &&
          opener?.closest("[data-notification]")
            ? current.entry.opener
            : opener;
        return {
          ...current,
          entry: { ...options, owner, message, opener: anchor },
          target: origin,
        };
      });
    },
    [id],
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
        return { id: current.id, location: current.location };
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

  const position = target === undefined ? PAGE_BAR : MODAL_BAR;
  const bar = (
    <div
      className={mergeClasses("pointer-events-none", position)}
      data-notification=""
    >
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
                label={SITE_COPY.closeNotification}
                onClick={close}
              />
            </>
          )
        }
      >
        {entry?.message}
      </FormStatus>
    </div>
  );
  const surface = target === undefined ? bar : createPortal(bar, target);
  return (
    <NotificationContext value={publish}>
      <MountContext value={mount}>
        {children}
        {surface}
      </MountContext>
    </NotificationContext>
  );
}

export { NotificationProvider };
