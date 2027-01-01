"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX, ReactNode } from "react";
import { createZoteroPassageAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import type {
  CollectionNode,
  ZoteroFormState,
  ZoteroOutcome,
  ZoteroSetup,
} from "@/domain/features/zotero/zotero-setup.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { FIRST_DAYS } from "@/shared/constants/schedules.ts";
import { MOST_ZOTERO_OBJECTS } from "@/shared/constants/zotero.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogCancel } from "@/web/base/dialog-actions.tsx";
import { DialogStepFoot } from "@/web/base/dialog-steps.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { Alert, Notice } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { DaysField } from "@/web/features/schedules/days-field.tsx";
import { CheckableFields } from "@/web/features/zotero/checkable-fields.tsx";
import { CollectionTree } from "@/web/features/zotero/collection-tree.tsx";
import { ConnectProblem } from "@/web/features/zotero/connect-problem.tsx";
import { ReconnectForm } from "@/web/features/zotero/reconnect-form.tsx";
import { useReportSetupBusy } from "@/web/features/zotero/zotero-setup-busy.ts";
import {
  CheckmarksTitle,
  ConnectedStep,
  SetupStep,
} from "@/web/features/zotero/zotero-setup-steps.tsx";
import { formProblems } from "@/web/shared/form-problems.ts";
import { useFormAction } from "@/web/shared/use-form-action.ts";

const IDLE: ZoteroFormState = { kind: "idle" };

function CreateForm({
  goalId,
  username,
  collections,
  shared,
}: {
  readonly goalId: GoalId;
  readonly username: string;
  readonly collections: readonly CollectionNode[];
  readonly shared: boolean;
}): JSX.Element {
  const t = useTranslations();
  const { state, form, busy } = useFormAction<ZoteroFormState>(
    createZoteroPassageAction,
    IDLE,
    ({ draft }) => ({
      kind: "problem",
      text: t("goalOverview.newPassage.failed"),
      draft,
    }),
  );
  useReportSetupBusy(busy);
  const { collectionKey, checkable } = state.draft ?? {};
  const { formProblem } = formProblems(state);
  const createLabel: string = busy ? t("zotero.setup.creating") : t("zotero.setup.create");
  return (
    <Stack as="form" {...form} gap={3} aria-label={t("zotero.setup.title")}>
      <input name="goalId" type="hidden" value={goalId} />
      <ol className="m-0 flex list-none flex-col p-0">
        <ConnectedStep username={username} />
        <SetupStep numeral="ii" state="now" title={t("zotero.setup.steps.collection")}>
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
        <SetupStep numeral="iv" state="later" title={t("schedule.heading")}>
          <DaysField kind="zotero-collection" days={FIRST_DAYS["zotero-collection"]} />
        </SetupStep>
      </ol>
      {shared === true && <Notice>{t("zotero.setup.shared")}</Notice>}
      {formProblem !== undefined && <Alert>{formProblem}</Alert>}
      <DialogStepFoot>
        <DialogCancel disabled={busy}>{t("goalOverview.newPassage.cancel")}</DialogCancel>
        <Button type="submit" busy={busy}>
          {createLabel}
        </Button>
      </DialogStepFoot>
    </Stack>
  );
}

function WaitingSteps({
  goalId,
  setup,
}: {
  readonly goalId: GoalId;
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
      <SetupStep numeral="i" state="now" title={t("zotero.setup.steps.connect")}>
        {setup.kind === "not-configured" && <Notice>{t("zotero.setup.notConfigured")}</Notice>}
        {setup.kind === "not-connected" && (
          <>
            <FieldHint>{t("zotero.setup.connectHint")}</FieldHint>
            <ReconnectForm goalId={goalId} section="zotero" label={t("zotero.setup.connect")} />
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
        <SetupStep numeral="ii" state={collectionState} title={t("zotero.setup.steps.collection")}>
          {collection}
        </SetupStep>
        <SetupStep numeral="iii" state="later" title={<CheckmarksTitle />} />
        <SetupStep numeral="iv" state="later" title={t("schedule.heading")} />
      </ol>
      <DialogStepFoot>
        <DialogCancel>{t("goalOverview.newPassage.cancel")}</DialogCancel>
      </DialogStepFoot>
    </>
  );
}

function ZoteroSetupPanel({
  goalId,
  setup,
  outcome,
  shared,
}: {
  readonly goalId: GoalId;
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
        goalId={goalId}
        username={setup.connection.username}
        collections={setup.collections}
        shared={shared}
      />
    ) : (
      <WaitingSteps goalId={goalId} setup={setup} />
    );
  return (
    <Stack gap={4}>
      {isNew && setup.kind === "connected" && (
        <p role="status" className="sr-only">
          {t("zotero.setup.connectedNow")}
        </p>
      )}
      {outcome === "failed" && <Alert>{t("zotero.setup.connectFailed")}</Alert>}
      {outcome === "access-ended" && <Alert>{t("zotero.setup.importProblems.access-ended")}</Alert>}
      <ConnectProblem outcome={outcome} />
      {steps}
    </Stack>
  );
}

export { ZoteroSetupPanel };
