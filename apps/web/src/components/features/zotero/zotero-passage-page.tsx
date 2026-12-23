"use client";

import { type JSX, useCallback, useOptimistic, useState } from "react";
import { syncZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Notice } from "@/components/base/form-message.tsx";
import { LocalTime } from "@/components/base/local-time.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { SearchField } from "@/components/base/search-field.tsx";
import {
  PassageEmpty,
  PassageHeader,
} from "@/components/features/passages/passage-heading.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import {
  splitReferences,
  withReferenceChange,
} from "@/components/features/zotero/reference-view.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import { ReconnectForm } from "./reconnect-form.tsx";
import { ZoteroFilterMenu } from "./zotero-filters.tsx";
import { ZoteroReferences } from "./zotero-references.tsx";

const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;

// The last successful sync time. The owner also sees the Sync button.
function SyncBar({
  questId,
  zotero,
  owner,
}: {
  readonly questId: GrimoireId;
  readonly zotero: ZoteroPassage;
  readonly owner: boolean;
}): JSX.Element {
  const { busy: syncing, request } = useRequest(
    ZOTERO_COPY.problems["zotero-unavailable"],
  );
  const { list } = zotero;
  const sync = useCallback((): void => {
    reportAsyncEventFailure(
      request(() => syncZoteroPassageAction(questId, list.id)),
    );
  }, [list.id, questId, request]);
  let label: string = COPY.sync;
  if (syncing) {
    label = COPY.syncing;
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {owner === true && (
        <Button onClick={sync} disabled={syncing} busy={syncing}>
          {label}
        </Button>
      )}
      <FieldHint className="ms-auto">
        {COPY.lastSynced}{" "}
        <LocalTime dateTime={zotero.syncedAt} detail="minute" />
      </FieldHint>
    </div>
  );
}

// How the last sync went, why the collection can't be reached, and for the
// owner, the way to reconnect.
function PassageNotices({
  questId,
  zotero,
  owner,
}: {
  readonly questId: GrimoireId;
  readonly zotero: ZoteroPassage;
  readonly owner: boolean;
}): JSX.Element {
  const { unavailable, lastSync, list } = zotero;
  let summary: string = COPY.synced;
  if (lastSync.kind === "failed") {
    summary = `${COPY.failed} ${ZOTERO_COPY.problems[lastSync.problem]}`;
  }
  const reconnect =
    owner &&
    (unavailable === "access-ended" || unavailable === "other-account");
  return (
    <>
      <Notice>{summary}</Notice>
      {unavailable !== undefined && (
        <Notice>{ZOTERO_COPY.unavailable[unavailable]}</Notice>
      )}
      {reconnect === true && (
        <ReconnectForm
          questId={questId}
          section={list.id}
          label={ZOTERO_COPY.setup.connect}
        />
      )}
    </>
  );
}

// A Zotero List passage on its own page, under its name in the header: the
// list's size, and for the quest's owner its settings and Sync;
// then the last sync, a search field, with the Filter menu when the list is
// checkable, and the references in the list's order.
function ZoteroPassagePage({
  questId,
  zotero,
  owner,
}: {
  readonly questId: GrimoireId;
  readonly zotero: ZoteroPassage;
  // Whether the viewer owns the quest.
  readonly owner: boolean;
}): JSX.Element {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(false);
  const clearFilter = useCallback((): void => {
    setFilter(false);
  }, []);
  const { list, checkable } = zotero;
  const hideChecked = checkable && filter;
  const [references, showChange] = useOptimistic(
    zotero.references,
    withReferenceChange,
  );
  const { open } = splitReferences(references);
  const { empty: ownerEmpty, emptyShared } = COPY;
  let empty: string = emptyShared;
  if (owner) {
    empty = ownerEmpty;
  }
  return (
    <PageWorkspace inset="quest" gap={4} className="list-page">
      <PassageHeader
        count={COPY.count(open.length)}
        actions={
          owner === true && (
            <PassageSettings questId={questId} zotero={zotero} />
          )
        }
      />
      <SyncBar questId={questId} zotero={zotero} owner={owner} />
      <PassageNotices questId={questId} zotero={zotero} owner={owner} />
      <div className="@container flex items-center gap-2">
        <SearchField
          label={COPY.search}
          value={search}
          onValueChange={setSearch}
        />
        {checkable === true && (
          <ZoteroFilterMenu hideChecked={hideChecked} onChange={setFilter} />
        )}
      </div>
      {zotero.references.length === 0 && <PassageEmpty>{empty}</PassageEmpty>}
      <ZoteroReferences
        questId={questId}
        listId={list.id}
        label={list.name}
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
