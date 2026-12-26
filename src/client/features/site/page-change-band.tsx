"use client";

import { useTranslations } from "next-intl";
import {
  type JSX,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useSyncExternalStore,
} from "react";
import { useSettling } from "@/client/shared/use-hydrated.ts";
import { subscribeToPageChanges } from "@/instrumentation-client.ts";

const BUSY_ELSEWHERE = '[aria-busy="true"]:not([data-trail-band])';

function subscribeToBusy(notify: () => void): () => void {
  const observer = new MutationObserver(notify);
  observer.observe(document.body, {
    attributeFilter: ["aria-busy"],
    childList: true,
    subtree: true,
  });
  return (): void => {
    observer.disconnect();
  };
}

function isBusyElsewhere(): boolean {
  return document.querySelector(BUSY_ELSEWHERE) !== null;
}

function isBusyOnServer(): boolean {
  return false;
}

function PageChangeBand({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const bandRef = useRef<HTMLElement>(null);
  const settling = useSettling();

  useLayoutEffect((): (() => void) | undefined => {
    const band = bandRef.current;
    if (band === null) {
      return undefined;
    }
    const element = band;
    const root = document.documentElement.style;
    function measure(): void {
      root.setProperty("--page-header-height", `${element.offsetHeight}px`);
      root.setProperty("--panel-tab-height", `${element.clientHeight}px`);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(band, { box: "border-box" });
    measure();
    return (): void => {
      observer.disconnect();
      root.removeProperty("--page-header-height");
      root.removeProperty("--panel-tab-height");
    };
  }, []);

  const [changingPage, setChangingPage] = useOptimistic<boolean>(false);
  useEffect(
    () =>
      subscribeToPageChanges(() => {
        setChangingPage(true);
      }),
    [setChangingPage],
  );

  const loadingElsewhere = useSyncExternalStore(
    subscribeToBusy,
    isBusyElsewhere,
    isBusyOnServer,
  );
  const animating: "" | undefined =
    changingPage || loadingElsewhere ? "" : undefined;

  return (
    <>
      <section
        aria-busy={changingPage || undefined}
        aria-label={t("site.breadcrumbs")}
        className="peer/band relative flex min-h-(--trail-band-min-height) min-w-0 items-center border-b border-line bg-(image:--trail-decoration) bg-trail-surface py-(--trail-band-padding) text-foreground trail-end has-[:is(button[data-side=right],.timer-panel)]:trail-end-tab lg:has-[.timer-panel[open]]:trail-end-timer-dock lg:has-[:is(button[data-side=right][aria-expanded=true])]:trail-end-dock"
        data-trail-band=""
        data-loading={animating}
        data-settling={settling}
        ref={bandRef}
      >
        {children}
      </section>
      <div
        className="pointer-events-none absolute inset-x-0 bottom-(--line-width) z-1 h-trail-loading overflow-hidden peer-data-loading/band:after:block peer-data-loading/band:after:h-full peer-data-loading/band:after:w-trail-loading-mark peer-data-loading/band:after:bg-header-gold motion-safe:peer-data-loading/band:after:animate-trail-loading"
        role="status"
      >
        <span className="sr-only">
          {changingPage === true && t("site.loading")}
        </span>
      </div>
    </>
  );
}

export { PageChangeBand };
