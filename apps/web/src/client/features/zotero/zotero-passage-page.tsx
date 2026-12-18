"use client";

import type { Route } from "next";
import {
  type JSX,
  useActionState,
  useCallback,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import {
  connectZoteroAction,
  syncZoteroPassageAction,
} from "@/actions/zotero/zotero-actions.ts";
import { PassageSettings } from "@/client/features/passages/passage-settings.tsx";
import { LocalTime } from "@/client/shared/local-time.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import { SearchField } from "@/client/shared/ui/search-field.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { ZoteroPassage } from "@/shared/contracts/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { ZOTERO_COPY } from "@/shared/presentation/copy/zotero.ts";
import {
  PassageEmpty,
  PassageHeader,
} from "@/shared/presentation/passages/passage-heading.tsx";
import { BackLink } from "@/shared/presentation/ui/back-link.tsx";
import { FieldHint } from "@/shared/presentation/ui/field-hint.tsx";
import { Alert, Notice } from "@/shared/presentation/ui/form-message.tsx";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";
import {
  NO_FILTERS,
  type ReferenceFilters,
  splitReferences,
  withReferenceChange,
} from "@/shared/presentation/zotero/reference-view.ts";
import { ZoteroFilterMenu } from "./zotero-filters.tsx";
import { ZoteroReferences } from "./zotero-references.tsx";

const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;

// The owner's button that sends them to Zotero to connect again, then back
// to this list, asking for permission to change the library when write is
// true.
function ReconnectForm({
  questId,
  section,
  write,
  label,
}: {
  readonly questId: GrimoireId;
  readonly section: string;
  readonly write: boolean;
  readonly label: string;
}): JSX.Element {
  const [state, submit, pending] = useActionState(connectZoteroAction, {});
  const problem = state.error;
  return (
    <form action={submit}>
      <input name="questId" type="hidden" value={questId} />
      <input name="section" type="hidden" value={section} />
      {write === true && <input name="write" type="hidden" value="on" />}
      <Button type="submit" disabled={pending}>
        {label}
      </Button>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </form>
  );
}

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
  const [syncing, startSync] = useTransition();
  const notify = useNotification();
  const { list } = zotero;
  const sync = useCallback((): void => {
    notify(undefined);
    startSync(async () => {
      const result = await syncZoteroPassageAction(questId, list.id);
      if (!result.ok) {
        notify(result.message, { error: true });
      }
    });
  }, [list.id, notify, questId]);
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
        <span className="text-muted text-sm italic">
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

// A Zotero Collection list on its own page: a link back to the quest, the
// list's name and size, and for the quest's owner its settings and Sync;
// then the last sync, a search field with the Filter menu, and the
// references in the list's order.
function ZoteroPassagePage({
  questId,
  quest,
  back,
  zotero,
  owner,
}: {
  readonly questId: GrimoireId;
  // The quest's name, for the link back to it.
  readonly quest: string;
  readonly back: Route;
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
  // The filters that read checkmarks wait while the list shows none.
  const checkable = checkmarks !== "hidden";
  const inEffect: ReferenceFilters = {
    ...filters,
    hideChecked: filters.hideChecked && checkable,
    uncheckedOrNotes: filters.uncheckedOrNotes && checkable,
  };
  return (
    <PageWorkspace
      inset="quest"
      flow="flex flex-col gap-4"
      className="list-page"
    >
      <PassageHeader
        title={list.name}
        count={COPY.count(open.length)}
        back={
          <BackLink href={back} aria-label={ZOTERO_COPY.setup.back(quest)}>
            {quest}
          </BackLink>
        }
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
          checkable={checkable}
          onChange={setFilters}
        />
      </div>
      {zotero.references.length === 0 && (
        <PassageEmpty>{COPY.empty}</PassageEmpty>
      )}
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

export { ReconnectForm, ZoteroPassagePage };
