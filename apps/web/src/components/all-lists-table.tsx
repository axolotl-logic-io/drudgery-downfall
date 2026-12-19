"use client";

import { type JSX, type ReactNode, useId } from "react";
import {
  type FolioList,
  folioSize,
  type PinChanger,
} from "@/components/folio-list.ts";
import { PinTable } from "@/components/pin-table.tsx";
import { ScrollCount } from "@/components/scroll-heading.tsx";
import {
  FolioSection,
  FolioSectionHeading,
} from "@/components/ui/folio-section.tsx";
import type { ListId } from "@/lists/list.ts";
import type { LocalDate } from "@/streaks/streaks.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";
import { QUEST_OVERVIEW_COPY } from "@/ui/copy/quest-overview.ts";

const COPY: typeof QUEST_OVERVIEW_COPY.allLists = QUEST_OVERVIEW_COPY.allLists;

// Every list of the quest, under its pinned lists, as a pin table, each
// name linked to its List page. newList is New list, under the table.
function AllListsTable({
  lists,
  pins,
  today,
  onPin,
  newList,
}: {
  readonly lists: readonly FolioList[];
  readonly pins: readonly ListId[];
  readonly today: LocalDate | undefined;
  readonly onPin: PinChanger;
  readonly newList: ReactNode;
}): JSX.Element {
  const headingId = useId();
  return (
    <FolioSection aria-labelledby={headingId} container={true}>
      <FolioSectionHeading id={headingId}>
        {COPY.title}{" "}
        <ScrollCount className="text-sm">
          {COPY.count(lists.length)}
        </ScrollCount>
      </FolioSectionHeading>
      {lists.length > 0 && (
        <PinTable
          labelledBy={headingId}
          place="all-lists"
          pinned={new Set(pins)}
          onPin={onPin}
          rows={lists.map((folio) => ({
            id: folio.list.id,
            name: folio.list.name,
            icon: `list-${folio.list.type}`,
            type: LISTS_COPY.types[folio.list.type],
            href: folio.href,
            size: folioSize(folio, today),
          }))}
        />
      )}
      <div className="flex flex-wrap items-center justify-end gap-x-3 [&>.notice]:rounded-none [&>.notice]:border-0 [&>.notice]:bg-transparent [&>.notice]:p-0 [&>.notice]:text-muted [&>.notice]:text-sm [&_.all-lists-new]:font-normal [&_.all-lists-new]:text-primary [&_.all-lists-new]:text-sm">
        {newList}
      </div>
    </FolioSection>
  );
}

export { AllListsTable };
