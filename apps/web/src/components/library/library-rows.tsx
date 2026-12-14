"use client";

import Link from "next/link";
import { type JSX, useCallback } from "react";
import type { LibraryEntry } from "@/components/library/library-data.ts";
import { QuestSeal } from "@/components/library/quest-seal.tsx";
import { FolioPin } from "@/components/pinned-list-card.tsx";
import { Card } from "@/components/ui/card.tsx";
import { FinderTag } from "@/components/ui/finder-results.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import type { QuestId } from "@/ids.ts";
import { formatCount } from "@/ui/copy/count.ts";
import { LIBRARY_COPY } from "@/ui/copy/library.ts";
import { QUEST_SHARING_COPY } from "@/ui/copy/quest-members.ts";
import { QUEST_STATUS_COPY } from "@/ui/copy/quest-status.ts";

function GrimoireMarks({
  entry,
}: {
  readonly entry: LibraryEntry;
}): JSX.Element {
  const { quest, resting } = entry;
  const sharing = QUEST_SHARING_COPY.mark(quest.sharing);
  return (
    <>
      {sharing !== undefined && (
        <FinderTag>
          <Icon className="size-3" line="glyph" name="people" />
          {sharing}
        </FinderTag>
      )}
      {resting === true && <FinderTag>{LIBRARY_COPY.resting}</FinderTag>}
      {quest.status === "deleted" && (
        <FinderTag>{QUEST_STATUS_COPY.labels.deleted}</FinderTag>
      )}
    </>
  );
}

function RowPin({
  id,
  name,
  pinned,
  onPin,
}: {
  readonly id: QuestId;
  readonly name: string;
  readonly pinned: boolean;
  readonly onPin: (id: QuestId, pinned: boolean) => void;
}): JSX.Element {
  const toggle = useCallback(
    (): void => onPin(id, !pinned),
    [id, onPin, pinned],
  );
  return (
    <FolioPin
      id={id}
      name={name}
      pinned={pinned}
      place="library-table"
      onToggle={toggle}
    />
  );
}

function LibraryRows({
  entries,
  pinned,
  onPin,
  headingId,
}: {
  readonly entries: readonly LibraryEntry[];
  readonly pinned: ReadonlySet<QuestId>;
  readonly onPin: (id: QuestId, pinned: boolean) => void;
  readonly headingId: string;
}): JSX.Element {
  return (
    <Card
      corners="soft"
      as="div"
      className="@container bg-surface p-0 shadow-control"
    >
      <table
        aria-labelledby={headingId}
        className="w-full border-collapse text-start text-sm"
      >
        <thead className="border-line/45 border-b font-heading text-muted text-xs">
          <tr>
            <th scope="col" className="w-(--target-size)">
              <span className="sr-only">{LIBRARY_COPY.pinned}</span>
            </th>
            <th scope="col" className="py-2 text-start font-normal">
              {LIBRARY_COPY.grimoire}
            </th>
            <th
              scope="col"
              className="@max-folio:hidden w-22 px-1.5 text-end font-normal"
            >
              {LIBRARY_COPY.passages}
            </th>
            <th
              scope="col"
              className="@max-folio:hidden w-22 px-1.5 text-end font-normal"
            >
              {LIBRARY_COPY.openTasks}
            </th>
            <th
              scope="col"
              className="@max-folio:hidden w-26 ps-1 pe-3 text-start font-normal"
            >
              {LIBRARY_COPY.lastActive}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const { quest, activity, listCount, openTasks, resting } = entry;
            const isPinned = pinned.has(quest.id);
            return (
              <tr
                key={quest.id}
                data-resting={resting || undefined}
                className="border-line/35 not-last:border-b data-resting:text-muted"
              >
                <td>
                  {quest.status === "active" && (
                    <RowPin
                      id={quest.id}
                      name={quest.name}
                      pinned={isPinned}
                      onPin={onPin}
                    />
                  )}
                </td>
                <th scope="row" className="pe-1 text-start font-normal">
                  <div className="flex min-w-0 items-center gap-2">
                    <QuestSeal quest={quest} resting={resting} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2">
                        <Link
                          className="wrap-anywhere inline-flex min-h-(--target-size) min-w-0 items-center hover:underline"
                          href={`/quests/${quest.id}`}
                        >
                          {quest.name}
                        </Link>
                        <GrimoireMarks entry={entry} />
                      </div>
                      <span className="block @folio:hidden pb-1 text-muted text-xs">
                        {LIBRARY_COPY.rowSummary(
                          listCount,
                          openTasks,
                          activity,
                        )}
                      </span>
                    </div>
                  </div>
                </th>
                <td className="@max-folio:hidden px-1.5 text-end tabular-nums">
                  {formatCount(listCount)}
                </td>
                <td className="@max-folio:hidden px-1.5 text-end tabular-nums">
                  {formatCount(openTasks)}
                </td>
                <td className="@max-folio:hidden whitespace-nowrap ps-1 pe-3 text-muted">
                  {activity}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

export { GrimoireMarks, LibraryRows };
