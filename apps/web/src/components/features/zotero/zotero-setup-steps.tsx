"use client";

import { type JSX, type ReactNode, useCallback } from "react";
import { disconnectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { ConfirmDialog } from "@/components/base/confirm-dialog.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { romanNumeral } from "@/components/features/zotero/roman-numeral.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

const COPY: typeof ZOTERO_COPY.setup = ZOTERO_COPY.setup;
const STEPS: typeof ZOTERO_COPY.setup.steps = ZOTERO_COPY.setup.steps;

// Where a setup step stands: finished, the one to do now, or one to come.
type StepState = "done" | "now" | "later";

// One numbered step of setup, with a rubric numeral, or a check once it
// is done, on a rail down to the next.
function SetupStep({
  number,
  state,
  title,
  children,
}: {
  readonly number: number;
  readonly state: StepState;
  readonly title: ReactNode;
  readonly children?: ReactNode;
}): JSX.Element {
  let mark = romanNumeral(number);
  if (state === "done") {
    mark = "✓";
  }
  return (
    <li
      className="group/setup-step relative grid grid-cols-row-leading gap-x-2.5 pb-3 not-last:after:absolute not-last:after:start-2.75 not-last:after:top-5.5 not-last:after:bottom-1 not-last:after:w-px not-last:after:bg-line/30"
      data-state={state}
    >
      <span
        className="relative grid size-5.5 place-items-center rounded-full border border-line bg-field font-heading text-xs font-semibold group-data-[state=done]/setup-step:border-primary group-data-[state=done]/setup-step:bg-primary group-data-[state=done]/setup-step:text-on-primary group-data-[state=now]/setup-step:border-(--rubric) group-data-[state=now]/setup-step:bg-(--rubric) group-data-[state=now]/setup-step:text-field"
        aria-hidden="true"
      >
        {mark}
      </span>
      <Stack gap={2}>
        <Heading as="h3" className="mt-0.5" size="part">
          {title}
        </Heading>
        {children}
      </Stack>
    </li>
  );
}

// The first step, done: the connected account, and change, which
// disconnects it so the owner can connect another.
function ConnectedStep({
  username,
}: {
  readonly username: string;
}): JSX.Element {
  const { busy, request } = useRequest(PASSAGES_COPY.saveFailed);
  const disconnect = useCallback((): void => {
    reportAsyncEventFailure(request(disconnectZoteroAction));
  }, [request]);
  const title = (
    <>
      {STEPS.connected}{" "}
      <small className="ms-1 font-body text-sm font-normal text-muted">
        <span className="sr-only">{COPY.connected(username)}</span>
        <span aria-hidden="true">{STEPS.connectedAs(username)}</span>
        <ConfirmDialog
          trigger={
            <Button
              variant="link"
              size="sm"
              tone="danger"
              disabled={busy}
              aria-label={STEPS.changeName}
            >
              {STEPS.change}
            </Button>
          }
          title={COPY.disconnectConfirm.title}
          description={COPY.disconnectConfirm.description}
          confirmLabel={COPY.disconnectConfirm.confirm}
          cancelLabel={COPY.disconnectConfirm.cancel}
          onConfirm={disconnect}
          tone="danger"
        />
      </small>
    </>
  );
  return <SetupStep number={1} state="done" title={title} />;
}

// The Checkmarks step's title: its name, and that it is optional.
function CheckmarksTitle(): JSX.Element {
  return (
    <>
      {STEPS.checkmarks}{" "}
      <small className="ms-1 font-body text-sm font-normal text-muted">
        {STEPS.optional}
      </small>
    </>
  );
}

export { CheckmarksTitle, ConnectedStep, SetupStep };
