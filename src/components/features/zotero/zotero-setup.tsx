"use client";

import { useTranslations } from "next-intl";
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
import { MOST_ZOTERO_OBJECTS } from "@/constants/features/zotero/zotero.ts";
import type {
  CollectionNode,
  ZoteroOutcome,
  ZoteroSetup,
} from "@/domain/features/zotero/zotero-setup.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";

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
  const t = useTranslations();
  const { state, form, busy } = useFormAction(
    createZoteroPassageAction,
    {},
    (previous) => ({
      ...previous,
      error: t("grimoireOverview.newPassage.failed"),
    }),
  );
  useReportSetupBusy(busy);
  const { collectionKey, checkable } = state.draft ?? {};
  const problem = state.error;
  const createLabel: string = busy
    ? t("zotero.setup.creating")
    : t("zotero.setup.create");
  return (
    <Stack as="form" {...form} gap={3} aria-label={t("zotero.setup.title")}>
      <input name="grimoireId" type="hidden" value={grimoireId} />
      <ol className="m-0 flex list-none flex-col p-0">
        <ConnectedStep username={username} />
        <SetupStep
          numeral="ii"
          state="now"
          title={t("zotero.setup.steps.collection")}
        >
          <Stack as="fieldset" gap={1}>
            <legend className="sr-only">{t("zotero.setup.collection")}</legend>
            <FieldHint>{t("zotero.setup.collectionHint")}</FieldHint>
            <div className="max-h-52 overflow-y-auto rounded-control border border-line bg-field p-1 inset-shadow-collection-field">
              <CollectionTree nodes={collections} chosen={collectionKey} />
            </div>
          </Stack>
        </SetupStep>
        <SetupStep numeral="iii" state="later" title={<CheckmarksTitle />}>
          <CheckableFields defaultChecked={checkable === "on"} />
        </SetupStep>
      </ol>
      {shared === true && <Notice>{t("zotero.setup.shared")}</Notice>}
      {problem !== undefined && <Alert>{problem}</Alert>}
      <DialogStepFoot>
        <DialogCancel disabled={busy}>
          {t("grimoireOverview.newPassage.cancel")}
        </DialogCancel>
        <Button type="submit" busy={busy}>
          {createLabel}
        </Button>
      </DialogStepFoot>
    </Stack>
  );
}

function WaitingSteps({
  grimoireId,
  setup,
}: {
  readonly grimoireId: GrimoireId;
  readonly setup: ZoteroSetup;
}): JSX.Element {
  const t = useTranslations();
  let connect: JSX.Element;
  let collection: ReactNode;
  if (setup.kind === "connected") {
    const { connection, collections } = setup;
    connect = <ConnectedStep username={connection.username} />;
    collection = (
      <Notice>
        {typeof collections === "string"
          ? t(`zotero.setup.collectionsProblems.${collections}`, {
              max: MOST_ZOTERO_OBJECTS,
            })
          : t("zotero.setup.noCollections")}
      </Notice>
    );
  } else {
    connect = (
      <SetupStep
        numeral="i"
        state="now"
        title={t("zotero.setup.steps.connect")}
      >
        {setup.kind === "not-configured" && (
          <Notice>{t("zotero.setup.notConfigured")}</Notice>
        )}
        {setup.kind === "not-connected" && (
          <>
            <FieldHint>{t("zotero.setup.connectHint")}</FieldHint>
            <ReconnectForm
              grimoireId={grimoireId}
              section="zotero"
              label={t("zotero.setup.connect")}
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
          title={t("zotero.setup.steps.collection")}
        >
          {collection}
        </SetupStep>
        <SetupStep numeral="iii" state="later" title={<CheckmarksTitle />} />
      </ol>
      <DialogStepFoot>
        <DialogCancel>{t("grimoireOverview.newPassage.cancel")}</DialogCancel>
      </DialogStepFoot>
    </>
  );
}

function ZoteroSetupPanel({
  grimoireId,
  setup,
  outcome,
  shared,
}: {
  readonly grimoireId: GrimoireId;
  readonly setup: ZoteroSetup;
  readonly outcome: ZoteroOutcome | undefined;
  readonly shared: boolean;
}): JSX.Element {
  const t = useTranslations();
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
        <p role="status" className="sr-only">
          {t("zotero.setup.connectedNow")}
        </p>
      )}
      {outcome === "failed" && <Alert>{t("zotero.setup.connectFailed")}</Alert>}
      {outcome === "access-ended" && (
        <Alert>{t("zotero.setup.importProblems.access-ended")}</Alert>
      )}
      <ConnectProblem outcome={outcome} />
      {steps}
    </Stack>
  );
}

export { ZoteroSetupPanel };
