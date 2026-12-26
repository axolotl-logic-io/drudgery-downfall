import {
  type Breadcrumb,
  BrowserClient,
  breadcrumbsIntegration,
  captureException,
  type ErrorEvent,
  type EventHint,
  globalHandlersIntegration,
  setCurrentClient,
} from "@sentry/browser";
import {
  describeError,
  isOurs,
} from "@/components/features/analytics/error-description.ts";
import { createErrorSender } from "@/components/features/analytics/error-sending.ts";
import { createErrorSteps } from "@/components/features/analytics/error-steps.ts";

// Sentry does nothing without an address of this form. Nothing is sent to it,
// because the transport below sends nothing.
const UNUSED_ADDRESS = "https://unused@sentry.invalid/0";

function sendNothing(): ReturnType<
  ConstructorParameters<typeof BrowserClient>[0]["transport"]
> {
  return {
    send: () => Promise.resolve({}),
    flush: () => Promise.resolve(true),
  };
}

// Sentry catches the errors and skips an error object that it has seen before.
// Its own events hold addresses and more, so each one is dropped, and only our
// short description goes to our own server.
function startSentry(): void {
  const steps = createErrorSteps();
  const send = createErrorSender();
  const client = new BrowserClient({
    dsn: UNUSED_ADDRESS,
    transport: sendNothing,
    stackParser: (): [] => [],
    integrations: [
      globalHandlersIntegration(),
      // A click's label can hold what someone wrote, so this leaves out clicks.
      breadcrumbsIntegration({ dom: false, sentry: false, xhr: false }),
    ],
    attachStacktrace: false,
    enhanceFetchErrorMessages: false,
    sendClientReports: false,
    dataCollection: { userInfo: false, urlQueryParams: false },
    beforeBreadcrumb: (breadcrumb: Breadcrumb): null => {
      steps.addFromSentry(breadcrumb);
      return null;
    },
    beforeSend: (_event: ErrorEvent, hint: EventHint): null => {
      const thrown = hint.originalException;
      if (isOurs(thrown)) {
        send(describeError(thrown, steps.latest()));
      }
      return null;
    },
  });
  setCurrentClient(client);
  client.init();
  document.addEventListener("click", steps.addClick, {
    capture: true,
    passive: true,
  });
}

function startErrorTracking(): void {
  try {
    startSentry();
  } catch {
    // The site works the same without error tracking.
  }
}

// React catches the errors that an error page shows, so the window never
// reports them.
function reportShownError(error: Error): void {
  captureException(error);
}

export { reportShownError, startErrorTracking };
