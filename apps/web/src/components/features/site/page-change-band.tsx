"use client";

import {
  type JSX,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useSyncExternalStore,
} from "react";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { useSettling } from "@/hooks/shared/use-hydrated.ts";
import { subscribeToPageChanges } from "@/instrumentation-client.ts";

// Controls mark themselves aria-busy while they work.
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

// The trail band's loading animation runs during navigation and while another
// control on the page is busy.
function PageChangeBand({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  const bandRef = useRef<HTMLElement>(null);
  // The header's measurements are on the page once it has hydrated.
  const settling = useSettling();

  // Message jumps clear the pinned header, and the panel controls match
  // the breadcrumb row even when the page title wraps.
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
  // The animation runs for both; only a page change marks the band busy
  // and says so, since what else is loading says so itself.
  let animating: "" | undefined;
  if (changingPage || loadingElsewhere) {
    animating = "";
  }

  return (
    <>
      <section
        aria-busy={changingPage || undefined}
        aria-label={SITE_COPY.breadcrumbs}
        className="peer/band relative flex min-h-(--trail-band-min-height) min-w-0 items-center border-b border-line bg-(image:--trail-decoration) bg-trail-surface py-(--trail-band-padding) text-foreground trail-end has-[:is(button[data-side=right],.timer-panel)]:trail-end-tab lg:has-[.timer-panel[open]]:trail-end-timer-dock lg:has-[:is(button[data-side=right][aria-expanded=true])]:trail-end-dock"
        data-trail-band=""
        data-loading={animating}
        data-settling={settling}
        ref={bandRef}
      >
        {children}
      </section>
      {/* A busy region can defer live announcements from its children. */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-(--line-width) z-1 h-trail-loading overflow-hidden peer-data-loading/band:after:block peer-data-loading/band:after:h-full peer-data-loading/band:after:w-trail-loading-mark peer-data-loading/band:after:bg-(--hud-gold) motion-safe:peer-data-loading/band:after:animate-trail-loading"
        role="status"
      >
        <span className="sr-only">
          {changingPage === true && SITE_COPY.loading}
        </span>
      </div>
    </>
  );
}

export { PageChangeBand };
