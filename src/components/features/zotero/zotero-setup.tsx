"use client";

import type { ComponentProps, JSX, ReactNode } from "react";
import { createZoteroPassageAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { DialogCancel } from "@/components/base/dialog-actions.tsx";
import { DialogStepFoot } from "@/components/base/dialog-steps.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Alert, Notice } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { CheckableFields } from "@/components/features/zotero/checkable-fields.tsx";
import { CollectionTree } from "@/components/features/zotero/collection-tree.tsx";
import { ConnectProblem } from "@/components/features/zotero/connect-problem.tsx";
import { ReconnectForm } from "@/components/features/zotero/reconnect-form.tsx";
import { useReportSetupBusy } from "@/components/features/zotero/zotero-setup-busy.ts";
import {
  CheckmarksTitle,
  ConnectedStep,
  SetupStep,
} from "@/components/features/zotero/zotero-setup-steps.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type {
  CollectionNode,
  ZoteroOutcome,
  ZoteroSetup,
} from "@/domain/features/zotero/zotero-setup.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";

const COPY: typeof ZOTERO_COPY.setup = ZOTERO_COPY.setup;
const STEPS: typeof ZOTERO_COPY.setup.steps = ZOTERO_COPY.setup.steps;

// Once Zotero is connected: the three steps, the collection to import and
// whether it is checkable, with Back, Cancel and Create and sync at the foot.
function CreateForm({
  grimoireId,
  username,
  collections,
  shared,
}: {
  readonly grimoireId: GrimoireId;
  readonly username: string;
  readonly collections: readonly CollectionNode[];
  readonly shared: boolean;
}): JSX.Element {
  const { state, form, busy } = useFormAction(
    createZoteroPassageAction,
    {},
    (previous) => ({
      ...previous,
      error: GRIMOIRE_OVERVIEW_COPY.newPassage.failed,
    }),
  );
  useReportSetupBusy(busy);
  const { collectionKey, checkable } = state.draft ?? {};
  const problem = state.error;
  const createLabel: string = busy ? COPY.creating : COPY.create;
  return (
    <Stack as="form" {...form} gap={3} aria-label={COPY.title}>
      <input name="grimoireId" type="hidden" value={grimoireId} />
      <ol className="m-0 flex list-none flex-col p-0">
        <ConnectedStep username={username} />
        <SetupStep numeral="ii" state="now" title={STEPS.collection}>
          <Stack as="fieldset" gap={1}>
            <legend className="sr-only">{COPY.collection}</legend>
            <FieldHint>{COPY.collectionHint}</FieldHint>
            <div className="max-h-52 overflow-y-auto rounded-control border border-line bg-field p-1 inset-shadow-collection-field">
              <CollectionTree nodes={collections} chosen={collectionKey} />
            </div>
          </Stack>
        </SetupStep>
        <SetupStep numeral="iii" state="later" title={<CheckmarksTitle />}>
          <CheckableFields defaultChecked={checkable === "on"} />
        </SetupStep>
      </ol>
      {shared === true && <Notice>{COPY.shared}</Notice>}
      {problem !== undefined && <Alert>{problem}</Alert>}
      <DialogStepFoot>
        <DialogCancel disabled={busy}>
          {GRIMOIRE_OVERVIEW_COPY.newPassage.cancel}
        </DialogCancel>
        <Button type="submit" busy={busy}>
          {createLabel}
        </Button>
      </DialogStepFoot>
    </Stack>
  );
}

// Before Zotero is connected, or without collections to choose: the
// steps, with what stops the owner going on, and Back and Cancel at the foot.
function WaitingSteps({
  grimoireId,
  setup,
}: {
  readonly grimoireId: GrimoireId;
  readonly setup: ZoteroSetup;
}): JSX.Element {
  let connect: JSX.Element;
  let collection: ReactNode;
  if (setup.kind === "connected") {
    const { connection, collections } = setup;
    connect = <ConnectedStep username={connection.username} />;
    collection = (
      <Notice>
        {typeof collections === "string"
          ? COPY.collectionsProblems[collections]
          : COPY.noCollections}
      </Notice>
    );
  } else {
    connect = (
      <SetupStep numeral="i" state="now" title={STEPS.connect}>
        {setup.kind === "not-configured" && (
          <Notice>{COPY.notConfigured}</Notice>
        )}
        {setup.kind === "not-connected" && (
          <>
            <FieldHint>{COPY.connectHint}</FieldHint>
            <ReconnectForm
              grimoireId={grimoireId}
              section="zotero"
              label={COPY.connect}
            />
          </>
        )}
      </SetupStep>
    );
  }
  const collectionState: ComponentProps<typeof SetupStep>["state"] =
    setup.kind === "connected" ? "now" : "later";
  return (
    <>
      <ol className="m-0 flex list-none flex-col p-0">
        {connect}
        <SetupStep
          numeral="ii"
          state={collectionState}
          title={STEPS.collection}
        >
          {collection}
        </SetupStep>
        <SetupStep numeral="iii" state="later" title={<CheckmarksTitle />} />
      </ol>
      <DialogStepFoot>
        <DialogCancel>{GRIMOIRE_OVERVIEW_COPY.newPassage.cancel}</DialogCancel>
      </DialogStepFoot>
    </>
  );
}

// Zotero setup in the New passage dialog, for the grimoire's owner, as three
// numbered steps: connect Zotero, choose a collection, and choose whether its
// references get checkmarks.
function ZoteroSetupPanel({
  grimoireId,
  setup,
  outcome,
  shared,
}: {
  readonly grimoireId: GrimoireId;
  readonly setup: ZoteroSetup;
  // How connecting went, if Zotero just sent the user back.
  readonly outcome: ZoteroOutcome | undefined;
  // Whether others can see the grimoire.
  readonly shared: boolean;
}): JSX.Element {
  const isNew = outcome === "connected" || outcome === "earlier-key-kept";
  const steps =
    setup.kind === "connected" &&
    typeof setup.collections !== "string" &&
    setup.collections.length > 0 ? (
      <CreateForm
        grimoireId={grimoireId}
        username={setup.connection.username}
        collections={setup.collections}
        shared={shared}
      />
    ) : (
      <WaitingSteps grimoireId={grimoireId} setup={setup} />
    );
  return (
    <Stack gap={4}>
      {isNew && setup.kind === "connected" && (
        // The Connected step shows it; a screen reader hears it once.
        <p role="status" className="sr-only">
          {COPY.connectedNow}
        </p>
      )}
      {outcome === "failed" && <Alert>{COPY.connectFailed}</Alert>}
      {outcome === "access-ended" && (
        <Alert>{COPY.importProblems["access-ended"]}</Alert>
      )}
      <ConnectProblem outcome={outcome} />
      {steps}
    </Stack>
  );
}

export { ZoteroSetupPanel };
