"use client";

import { type ComponentProps, type JSX, type ReactNode, useState } from "react";
import { createZoteroPassageAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { DialogStepFoot } from "@/components/base/dialog-steps.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Alert, Notice } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { CheckableFields } from "@/components/features/zotero/checkable-fields.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type {
  CollectionNode,
  ZoteroSetup,
} from "@/domain/features/zotero/zotero-setup.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { CollectionTree } from "./collection-tree.tsx";
import { ReconnectForm } from "./reconnect-form.tsx";
import {
  CheckmarksTitle,
  ConnectedStep,
  SetupStep,
} from "./zotero-setup-steps.tsx";

const COPY: typeof ZOTERO_COPY.setup = ZOTERO_COPY.setup;
const STEPS: typeof ZOTERO_COPY.setup.steps = ZOTERO_COPY.setup.steps;

// Once Zotero is connected: the three steps, the collection to import and
// whether it is checkable, with Back and Create and sync at the foot.
function CreateForm({
  questId,
  username,
  collections,
  writeAccess,
  shared,
}: {
  readonly questId: GrimoireId;
  readonly username: string;
  readonly collections: readonly CollectionNode[];
  readonly writeAccess: boolean;
  readonly shared: boolean;
}): JSX.Element {
  const { state, form, pending } = useFormAction(
    createZoteroPassageAction,
    {},
    (previous) => ({
      ...previous,
      error: GRIMOIRE_OVERVIEW_COPY.newPassage.failed,
    }),
  );
  const {
    collectionKey: collectionDraft,
    tag: tagDraft,
    checkable: checkableDraft,
  } = state.draft ?? {};
  const [checkable, setCheckable] = useState<boolean>(checkableDraft === "on");
  const blocked = checkable && !writeAccess;
  const problem = state.error;
  let createLabel: string = COPY.create;
  if (pending) {
    createLabel = COPY.creating;
  }
  return (
    <>
      <Stack as="form" {...form} gap={3} aria-label={COPY.title}>
        <input name="questId" type="hidden" value={questId} />
        <ol className="m-0 flex list-none flex-col p-0">
          <ConnectedStep username={username} />
          <SetupStep number={2} state="now" title={STEPS.collection}>
            <Stack as="fieldset" gap={1}>
              <legend className="sr-only">{COPY.collection}</legend>
              <FieldHint>{COPY.collectionHint}</FieldHint>
              <div className="max-h-52 overflow-y-auto rounded-control border border-line bg-field p-1 inset-shadow-collection-field">
                <CollectionTree nodes={collections} chosen={collectionDraft} />
              </div>
            </Stack>
          </SetupStep>
          <SetupStep number={3} state="later" title={<CheckmarksTitle />}>
            <CheckableFields
              checkable={checkable}
              tag={tagDraft}
              onCheckable={setCheckable}
              offHint={STEPS.checkmarksOff}
            />
            {blocked === true && <Notice>{COPY.needsWrite}</Notice>}
          </SetupStep>
        </ol>
        {shared === true && <Notice>{COPY.shared}</Notice>}
        {problem !== undefined && <Alert>{problem}</Alert>}
        <DialogStepFoot>
          <Button type="submit" disabled={pending || blocked} busy={pending}>
            {createLabel}
          </Button>
        </DialogStepFoot>
      </Stack>
      {blocked === true && (
        <ReconnectForm
          questId={questId}
          section="zotero"
          write={true}
          label={COPY.connectWithWrite}
        />
      )}
    </>
  );
}

// Before Zotero is connected, or without collections to choose: the
// steps, with what stops the owner going on, and Back at the foot.
function WaitingSteps({
  questId,
  setup,
}: {
  readonly questId: GrimoireId;
  readonly setup: ZoteroSetup;
}): JSX.Element {
  let connect: JSX.Element;
  let collection: ReactNode;
  if (setup.kind === "connected") {
    connect = <ConnectedStep username={setup.connection.username} />;
    collection = <Notice>{COPY.collectionsUnavailable}</Notice>;
    if (setup.collections?.length === 0) {
      collection = <Notice>{COPY.noCollections}</Notice>;
    }
  } else {
    connect = (
      <SetupStep number={1} state="now" title={STEPS.connect}>
        {setup.kind === "not-configured" && (
          <Notice>{ZOTERO_COPY.problems["not-configured"]}</Notice>
        )}
        {setup.kind === "not-connected" && (
          <>
            <FieldHint>{COPY.connectHint}</FieldHint>
            <ReconnectForm
              questId={questId}
              section="zotero"
              write={true}
              label={COPY.connect}
            />
          </>
        )}
      </SetupStep>
    );
  }
  let collectionState: ComponentProps<typeof SetupStep>["state"] = "later";
  if (setup.kind === "connected") {
    collectionState = "now";
  }
  return (
    <>
      <ol className="m-0 flex list-none flex-col p-0">
        {connect}
        <SetupStep number={2} state={collectionState} title={STEPS.collection}>
          {collection}
        </SetupStep>
        <SetupStep number={3} state="later" title={<CheckmarksTitle />} />
      </ol>
      <DialogStepFoot />
    </>
  );
}

// Zotero setup in the New list dialog, for the quest's owner, as three
// numbered steps: connect Zotero, choose a collection, and choose whether
// its references get checkmarks.
function ZoteroSetupPanel({
  questId,
  setup,
  outcome,
  shared,
}: {
  readonly questId: GrimoireId;
  readonly setup: ZoteroSetup;
  // What Zotero answered when it sent the user back, if it just did.
  readonly outcome: "connected" | "failed" | undefined;
  // Whether others can see the quest.
  readonly shared: boolean;
}): JSX.Element {
  let steps = <WaitingSteps questId={questId} setup={setup} />;
  if (
    setup.kind === "connected" &&
    setup.collections !== undefined &&
    setup.collections.length > 0
  ) {
    steps = (
      <CreateForm
        questId={questId}
        username={setup.connection.username}
        collections={setup.collections}
        writeAccess={setup.connection.writeAccess}
        shared={shared}
      />
    );
  }
  return (
    <Stack gap={4}>
      {outcome === "connected" && setup.kind === "connected" && (
        // The Connected step shows it; a screen reader hears it once.
        <p role="status" className="sr-only">
          {COPY.connectedNow}
        </p>
      )}
      {outcome === "failed" && <Alert>{COPY.connectFailed}</Alert>}
      {steps}
    </Stack>
  );
}

export { ZoteroSetupPanel };
