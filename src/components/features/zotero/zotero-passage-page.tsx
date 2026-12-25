"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, type JSX, useOptimistic, useState } from "react";
import { syncZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Notice } from "@/components/base/form-message.tsx";
import { LocalTime } from "@/components/base/local-time.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { SearchField } from "@/components/base/search-field.tsx";
import { PassageEmpty } from "@/components/features/passages/passage-heading.tsx";
import { ConnectProblem } from "@/components/features/zotero/connect-problem.tsx";
import { ReconnectForm } from "@/components/features/zotero/reconnect-form.tsx";
import { withReferenceChange } from "@/components/features/zotero/reference-view.ts";
import { ZoteroReferences } from "@/components/features/zotero/zotero-references.tsx";
import { MOST_ZOTERO_OBJECTS } from "@/constants/features/zotero/zotero.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { ZoteroOutcome } from "@/domain/features/zotero/zotero-setup.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import type { Translate } from "@/i18n/translate.ts";

function SyncBar({
  grimoireId,
  zotero,
  owner,
}: {
  readonly grimoireId: GrimoireId;
  readonly zotero: ZoteroPassage;
  readonly owner: boolean;
}): JSX.Element {
  const t = useTranslations();
  const { busy: syncing, request } = useRequest(t("zotero.list.syncFailed"));
  const { passage } = zotero;
  function sync(): void {
    reportAsyncEventFailure(
      request(() => syncZoteroPassageAction(grimoireId, passage.id)),
    );
  }
  const label: string = syncing
    ? t("zotero.list.syncing")
    : t("zotero.list.sync");
  return (
    <div className="flex flex-wrap items-center gap-3">
      {owner === true && (
        <Button onClick={sync} busy={syncing}>
          {label}
        </Button>
      )}
      <FieldHint className="ms-auto">
        {t("zotero.list.lastSynced")}{" "}
        <LocalTime dateTime={zotero.syncedAt} detail="minute" />
      </FieldHint>
    </div>
  );
}

function syncProblem(
  t: Translate,
  { unavailable, lastSyncProblem }: ZoteroPassage,
  isOwner: boolean,
): string | undefined {
  if (unavailable === null && lastSyncProblem === null) {
    return undefined;
  }
  if (!isOwner) {
    const reason =
      unavailable === null
        ? t("zotero.list.failed")
        : t(`zotero.unavailable.${unavailable}`);
    return `${reason} ${t("zotero.list.askOwner")}`;
  }
  const texts: string[] = [];
  if (unavailable !== null) {
    texts.push(
      t(`zotero.problems.${unavailable}`, { max: MOST_ZOTERO_OBJECTS }),
    );
  }
  if (lastSyncProblem !== null && lastSyncProblem !== unavailable) {
    texts.push(
      t("zotero.list.failed"),
      t(`zotero.problems.${lastSyncProblem}`, { max: MOST_ZOTERO_OBJECTS }),
    );
  }
  return texts.join(" ");
}

function PassageNotices({
  grimoireId,
  zotero,
  owner,
  outcome,
}: ComponentProps<typeof ZoteroPassagePage>): JSX.Element {
  const t = useTranslations();
  const { unavailable, passage } = zotero;
  const problem = syncProblem(t, zotero, owner);
  const reconnect =
    owner &&
    (unavailable === "access-ended" || unavailable === "other-account");
  return (
    <>
      {problem !== undefined && <Notice>{problem}</Notice>}
      {owner === true && <ConnectProblem outcome={outcome} />}
      {reconnect === true && (
        <ReconnectForm
          grimoireId={grimoireId}
          section={passage.id}
          label={t("zotero.setup.connect")}
        />
      )}
    </>
  );
}

function ZoteroPassagePage({
  grimoireId,
  zotero,
  owner,
  outcome,
}: {
  readonly grimoireId: GrimoireId;
  readonly zotero: ZoteroPassage;
  readonly owner: boolean;
  readonly outcome?: ZoteroOutcome | undefined;
}): JSX.Element {
  const t = useTranslations();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<boolean>(false);
  function toggleFilter(): void {
    setFilter(!filter);
  }
  function clearFilter(): void {
    setFilter(false);
  }
  const { passage, checkable } = zotero;
  const hideChecked = checkable && filter;
  const [references, showChange] = useOptimistic(
    zotero.references,
    withReferenceChange,
  );

  const empty: string = owner
    ? t("zotero.list.empty", { button: t("zotero.list.sync") })
    : t("zotero.list.emptyShared");
  return (
    <PageWorkspace inset="padded" gap={4}>
      <SyncBar grimoireId={grimoireId} zotero={zotero} owner={owner} />
      <PassageNotices
        grimoireId={grimoireId}
        zotero={zotero}
        owner={owner}
        outcome={outcome}
      />
      <div className="flex items-center gap-2">
        <SearchField
          label={t("zotero.list.search")}
          value={search}
          onValueChange={setSearch}
        />
        {checkable === true && (
          <Button
            variant="secondary"
            icon="filter"
            className="shrink-0"
            pressed={hideChecked}
            onClick={toggleFilter}
          >
            {t("zotero.filters.hideChecked")}
          </Button>
        )}
      </div>
      {zotero.references.length === 0 && <PassageEmpty>{empty}</PassageEmpty>}
      <ZoteroReferences
        grimoireId={grimoireId}
        passageId={passage.id}
        label={passage.name}
        references={references}
        showChange={showChange}
        checkable={checkable}
        search={search}
        hideChecked={hideChecked}
        onClearFilter={clearFilter}
      />
    </PageWorkspace>
  );
}

export { ZoteroPassagePage };
