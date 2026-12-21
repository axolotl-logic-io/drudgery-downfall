"use client";

import Link from "next/link";
import type { JSX } from "react";
import { GrimoireSeal } from "@/client/features/grimoires/grimoire-seal.tsx";
import { FolioPin } from "@/client/shared/ui/pinned-card.tsx";
import type { GrimoireListEntry } from "@/shared/domain/grimoires/grimoire-list.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { formatCount } from "@/shared/presentation/copy/count.ts";
import { GRIMOIRE_SHARING_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/shared/presentation/copy/grimoire-status.ts";
import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { Card } from "@/shared/presentation/ui/card.tsx";
import { FinderTag } from "@/shared/presentation/ui/finder-results.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

function GrimoireMarks({
  entry,
}: {
  readonly entry: GrimoireListEntry;
}): JSX.Element {
  const { quest, resting } = entry;
  const sharing = GRIMOIRE_SHARING_COPY.mark(quest.sharing);
  return (
    <>
      {sharing !== undefined && (
        <FinderTag>
          <Icon className="size-3" line="glyph" name="people" />
          {sharing}
        </FinderTag>
      )}
      {resting === true && <FinderTag>{GRIMOIRES_PAGE_COPY.resting}</FinderTag>}
      {quest.status === "deleted" && (
        <FinderTag>{GRIMOIRE_STATUS_COPY.labels.deleted}</FinderTag>
      )}
    </>
  );
}

function AllGrimoiresTable({
  entries,
  pinned,
  onPin,
  headingId,
}: {
  readonly entries: readonly GrimoireListEntry[];
  readonly pinned: ReadonlySet<GrimoireId>;
  readonly onPin: (id: GrimoireId, pinned: boolean) => void;
  readonly headingId: string;
}): JSX.Element {
  return (
    <Card as="div" className="@container p-0">
      <table
        aria-labelledby={headingId}
        className="w-full border-collapse text-start text-sm"
      >
        <thead className="border-line/45 border-b font-heading text-muted text-xs">
          <tr>
            <th scope="col" className="w-target">
              <span className="sr-only">{GRIMOIRES_PAGE_COPY.pinned}</span>
            </th>
            <th scope="col" className="py-2 text-start font-normal">
              {GRIMOIRES_PAGE_COPY.grimoire}
            </th>
            <th
              scope="col"
              className="@max-folio:hidden w-22 px-1.5 text-end font-normal"
            >
              {GRIMOIRES_PAGE_COPY.passages}
            </th>
            <th
              scope="col"
              className="@max-folio:hidden w-22 px-1.5 text-end font-normal"
            >
              {GRIMOIRES_PAGE_COPY.openTasks}
            </th>
            <th
              scope="col"
              className="@max-folio:hidden w-26 ps-1 pe-3 text-start font-normal"
            >
              {GRIMOIRES_PAGE_COPY.lastActive}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const { quest, activity, passageCount, openTasks, resting } = entry;
            const isPinned = pinned.has(quest.id);
            return (
              <tr
                key={quest.id}
                data-resting={resting || undefined}
                className="border-line/35 not-last:border-b data-resting:text-muted"
              >
                <td>
                  {quest.status === "active" && (
                    <FolioPin
                      id={quest.id}
                      name={quest.name}
                      pinned={isPinned}
                      place="grimoires-table"
                      onPin={onPin}
                    />
                  )}
                </td>
                <th scope="row" className="pe-1 text-start font-normal">
                  <div className="flex min-w-0 items-center gap-2">
                    <GrimoireSeal quest={quest} resting={resting} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2">
                        <Link
                          className="wrap-anywhere inline-flex min-h-target min-w-0 items-center hover:underline"
                          href={grimoirePath(quest.id)}
                        >
                          {quest.name}
                        </Link>
                        <GrimoireMarks entry={entry} />
                      </div>
                      <span className="block @folio:hidden pb-1 text-muted text-xs">
                        {GRIMOIRES_PAGE_COPY.rowSummary(
                          passageCount,
                          openTasks,
                          activity,
                        )}
                      </span>
                    </div>
                  </div>
                </th>
                <td className="@max-folio:hidden px-1.5 text-end tabular-nums">
                  {formatCount(passageCount)}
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

export { AllGrimoiresTable, GrimoireMarks };
