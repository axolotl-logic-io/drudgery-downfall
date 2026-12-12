"use client";

import {
  createContext,
  type JSX,
  type ReactNode,
  use,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button.tsx";
import { FormStatus } from "@/components/ui/form-message.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import {
  NotificationContext,
  type NotificationOptions,
  type Publish,
} from "@/components/ui/use-notification.ts";
import { usePanelLocation } from "@/components/use-panel-location.ts";
import { SITE_COPY } from "@/ui/copy/site.ts";

interface Entry extends NotificationOptions {
  readonly owner: string;
  readonly message: ReactNode;
  readonly opener: Element | null;
  readonly target: HTMLDivElement | undefined;
}

interface Visit {
  readonly location: string;
  readonly id: symbol;
  readonly entry?: Entry;
}

type Mount = (element: HTMLDivElement | null) => (() => void) | undefined;
const MountContext = createContext<Mount | undefined>(undefined);
MountContext.displayName = "NotificationTarget";
const PAGE_BAR =
  "fixed inset-x-3 bottom-notification-bottom z-30 mx-auto max-w-lg max-sm:[:root:has([data-essay-dock])_&]:bottom-paragraph-bottom";
const MODAL_BAR = "absolute inset-x-0 bottom-0 z-20 mx-auto max-w-lg";
const DIALOG = "[role=dialog], [role=alertdialog], dialog";

// Keep the same notification reachable when a modal makes the page inert.
function NotificationTarget({
  className,
}: {
  readonly className: string;
}): JSX.Element {
  return <div className={className} ref={use(MountContext)} />;
}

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
  const mount = useCallback<Mount>((element) => {
    if (element === null) {
      return;
    }
    targetsRef.current = [...targetsRef.current, element];
    setTarget(element);
    return (): void => {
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
        if (current.id !== id) {
          return current;
        }
        if (message === undefined || message === null || message === "") {
          if (current.entry?.owner === owner) {
            return { id, location: current.location };
          }
          return current;
        }
        let anchor = opener;
        if (
          current.entry?.owner === owner &&
          opener?.closest("[data-notification]")
        ) {
          anchor = current.entry.opener;
        }
        return {
          ...current,
          entry: { ...options, owner, message, opener: anchor, target: origin },
        };
      });
    },
    [id],
  );
  let { entry } = visit;
  if (target !== undefined && target !== entry?.target) {
    entry = undefined;
  }
  const ref = useRef<HTMLDivElement>(null);
  const [busy, start] = useTransition();
  useLayoutEffect(() => {
    if (entry?.focus === true) {
      ref.current?.focus({ preventScroll: true });
    }
  }, [entry]);
  const close = useCallback((): void => {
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
  }, [entry]);
  const run = useCallback((): void => {
    if (entry?.action !== undefined && !busy) {
      const { action } = entry;
      ref.current?.focus({ preventScroll: true });
      start(async () => {
        await Promise.resolve().then(action.run).catch(globalThis.reportError);
      });
    }
  }, [entry, busy]);

  let position = PAGE_BAR;
  if (target !== undefined) {
    position = MODAL_BAR;
  }
  const bar = (
    <div className={`pointer-events-none ${position}`} data-notification="">
      <FormStatus
        layout="notification"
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
                aria-label={SITE_COPY.closeNotification}
                onClick={close}
                variant="quiet"
              >
                <Icon name="close" />
              </Button>
            </>
          )
        }
      >
        {entry?.message}
      </FormStatus>
    </div>
  );
  let surface = bar;
  if (target !== undefined) {
    surface = createPortal(bar, target);
  }
  return (
    <NotificationContext value={publish}>
      <MountContext value={mount}>
        {children}
        {surface}
      </MountContext>
    </NotificationContext>
  );
}

export { NotificationProvider, NotificationTarget };
