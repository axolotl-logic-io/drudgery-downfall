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
  NO_FILTERS,
  type ReferenceFilters,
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

// What the last sync sent or left waiting, and each work it skipped because
// the work left the collection.
function SyncSummary({
  zotero,
}: {
  readonly zotero: ZoteroPassage;
}): JSX.Element {
  const { lastSync } = zotero;
  let summary = COPY.synced(lastSync);
  if (lastSync.kind === "failed") {
    summary = `${COPY.failed(lastSync)} ${ZOTERO_COPY.problems[lastSync.problem]}`;
  }
  return (
    <div>
      <Notice>{summary}</Notice>
      {lastSync.skipped.length > 0 && (
        <div>
          <p>{COPY.skipped}</p>
          <ul className="list-disc ps-6">
            {lastSync.skipped.map(({ key, text }) => (
              <li key={key}>{text}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// How many checkmark changes and notes wait for the next sync.
function waitingOf(zotero: ZoteroPassage): {
  readonly marks: number;
  readonly notes: number;
} {
  let marks = 0;
  let notes = 0;
  for (const reference of zotero.references) {
    marks += Number(reference.pending !== undefined);
    notes += reference.notes.filter(({ waiting }) => waiting).length;
  }
  return { marks, notes };
}

// The last successful sync time. The owner also sees the Sync button and
// how many changes are waiting.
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
      {owner === true && zotero.pending > 0 && (
        <span className="text-sm text-muted italic">
          {COPY.pending(waitingOf(zotero))}
        </span>
      )}
      <FieldHint className="ms-auto">
        {COPY.lastSynced}{" "}
        <LocalTime dateTime={zotero.syncedAt} detail="minute" />
      </FieldHint>
    </div>
  );
}

// Why marks are closed or checkmarks are missing, and for the owner, the
// way to reconnect.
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
  const reconnect =
    owner &&
    (unavailable === "access-ended" ||
      unavailable === "other-account" ||
      (lastSync.kind === "failed" && lastSync.problem === "no-write-access"));
  return (
    <>
      {unavailable !== undefined && (
        <Notice>
          {ZOTERO_COPY.unavailable[unavailable]}{" "}
          {zotero.checkmarkTag !== undefined && COPY.marksClosed}
        </Notice>
      )}
      {zotero.checkmarkTag !== undefined && !zotero.checkmarksShown && (
        <Notice>{COPY.newTag}</Notice>
      )}
      {reconnect === true && (
        <ReconnectForm
          questId={questId}
          section={list.id}
          write={
            zotero.checkmarkTag !== undefined ||
            (lastSync.kind === "failed" &&
              lastSync.problem === "no-write-access")
          }
          label={ZOTERO_COPY.setup.connect}
        />
      )}
    </>
  );
}

// A Zotero List passage on its own page, under its name in the header: the
// list's size, and for the quest's owner its settings and Sync;
// then the last sync, a search field with the Filter menu, and the
// references in the list's order.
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
  const [filters, setFilters] = useState<ReferenceFilters>(NO_FILTERS);
  const clearFilters = useCallback((): void => {
    setFilters(NO_FILTERS);
  }, []);
  const { list } = zotero;
  const [references, showChange] = useOptimistic(
    zotero.references,
    withReferenceChange,
  );
  const { open } = splitReferences(references);
  let checkmarks: "markable" | "shown" | "hidden" = "hidden";
  if (zotero.markable) {
    checkmarks = "markable";
  } else if (zotero.checkmarksShown) {
    checkmarks = "shown";
  }
  const { empty: ownerEmpty, emptyShared } = COPY;
  let empty: string = emptyShared;
  if (owner) {
    empty = ownerEmpty;
  }
  // The filters that read checkmarks wait while the list shows none.
  const hasCheckmarks = checkmarks !== "hidden";
  const inEffect: ReferenceFilters = {
    ...filters,
    hideChecked: filters.hideChecked && hasCheckmarks,
    uncheckedOrNotes: filters.uncheckedOrNotes && hasCheckmarks,
  };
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
      <SyncSummary zotero={zotero} />
      <PassageNotices questId={questId} zotero={zotero} owner={owner} />
      <div className="@container flex items-center gap-2">
        <SearchField
          label={COPY.search}
          value={search}
          onValueChange={setSearch}
        />
        <ZoteroFilterMenu
          filters={inEffect}
          checkable={hasCheckmarks}
          onChange={setFilters}
        />
      </div>
      {zotero.references.length === 0 && <PassageEmpty>{empty}</PassageEmpty>}
      <ZoteroReferences
        questId={questId}
        listId={list.id}
        label={list.name}
        references={references}
        showChange={showChange}
        checkmarks={checkmarks}
        notesOpen={zotero.unavailable === undefined}
        search={search}
        filters={inEffect}
        onClearFilters={clearFilters}
      />
    </PageWorkspace>
  );
}

export { ZoteroPassagePage };
