"use client";

import { type ComponentProps, type JSX, useOptimistic, useState } from "react";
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
import { ConnectProblem } from "@/components/features/zotero/connect-problem.tsx";
import { ReconnectForm } from "@/components/features/zotero/reconnect-form.tsx";
import {
  splitReferences,
  withReferenceChange,
} from "@/components/features/zotero/reference-view.ts";
import { ZoteroReferences } from "@/components/features/zotero/zotero-references.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { ZoteroOutcome } from "@/domain/features/zotero/zotero-setup.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;

// The last successful sync time. The owner also sees the Sync button.
function SyncBar({
  grimoireId,
  zotero,
  owner,
}: {
  readonly grimoireId: GrimoireId;
  readonly zotero: ZoteroPassage;
  readonly owner: boolean;
}): JSX.Element {
  const { busy: syncing, request } = useRequest(COPY.syncFailed);
  const { passage } = zotero;
  function sync(): void {
    reportAsyncEventFailure(
      request(() => syncZoteroPassageAction(grimoireId, passage.id)),
    );
  }
  const label: string = syncing ? COPY.syncing : COPY.sync;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {owner === true && (
        <Button onClick={sync} busy={syncing}>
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

// Why the references may be out of date, if they are: the collection can't be
// reached, or the last sync failed. The owner reads what to do about each, and
// everyone else whom to ask.
function syncProblem(
  { unavailable, lastSync }: ZoteroPassage,
  isOwner: boolean,
): string | undefined {
  const failure = lastSync.kind === "failed" ? lastSync.problem : undefined;
  if (unavailable === undefined && failure === undefined) {
    return undefined;
  }
  if (!isOwner) {
    const reason =
      unavailable === undefined
        ? COPY.failed
        : ZOTERO_COPY.unavailable[unavailable];
    return `${reason} ${COPY.askOwner}`;
  }
  const texts: string[] = [];
  if (unavailable !== undefined) {
    texts.push(ZOTERO_COPY.problems[unavailable]);
  }
  if (failure !== undefined && failure !== unavailable) {
    texts.push(COPY.failed, ZOTERO_COPY.problems[failure]);
  }
  return texts.join(" ");
}

// Why the references may be out of date, and for the owner, the way to
// reconnect and what went wrong with that.
function PassageNotices({
  grimoireId,
  zotero,
  owner,
  outcome,
}: ComponentProps<typeof ZoteroPassagePage>): JSX.Element {
  const { unavailable, passage } = zotero;
  const problem = syncProblem(zotero, owner);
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
          label={ZOTERO_COPY.setup.connect}
        />
      )}
    </>
  );
}

// A Zotero List passage on its own page, under its name in the header: the
// passage's size, and for the grimoire's owner its settings and Sync;
// then why the references may be out of date, a search field, with Hide checked
// when the passage is checkable, and the references in the passage's order.
// Hide checked is that page's own: other people in the grimoire never see it.
function ZoteroPassagePage({
  grimoireId,
  zotero,
  owner,
  outcome,
}: {
  readonly grimoireId: GrimoireId;
  readonly zotero: ZoteroPassage;
  // Whether the viewer owns the grimoire.
  readonly owner: boolean;
  // How connecting went, if Zotero just sent the owner back.
  readonly outcome?: ZoteroOutcome | undefined;
}): JSX.Element {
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
  const { open } = splitReferences(references);
  const { empty: ownerEmpty, emptyShared } = COPY;
  const empty: string = owner ? ownerEmpty : emptyShared;
  return (
    <PageWorkspace inset="padded" gap={4}>
      <PassageHeader
        count={COPY.count(open.length)}
        actions={
          owner === true && (
            <PassageSettings grimoireId={grimoireId} zotero={zotero} />
          )
        }
      />
      <SyncBar grimoireId={grimoireId} zotero={zotero} owner={owner} />
      <PassageNotices
        grimoireId={grimoireId}
        zotero={zotero}
        owner={owner}
        outcome={outcome}
      />
      <div className="flex items-center gap-2">
        <SearchField
          label={COPY.search}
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
            {ZOTERO_COPY.filters.hideChecked}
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
