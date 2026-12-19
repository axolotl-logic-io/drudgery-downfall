"use client";

import Link from "next/link";
import { type JSX, type ReactNode, useId } from "react";
import { FolioPin } from "@/client/shared/ui/pinned-card.tsx";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { PassageCount } from "@/shared/presentation/passages/passage-heading.tsx";
import {
  type PassageSummary,
  type PinChanger,
  passageSize,
} from "@/shared/presentation/passages/passage-summary.ts";
import {
  FolioSection,
  FolioSectionHeading,
} from "@/shared/presentation/ui/folio-section.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

const COPY: typeof GRIMOIRE_OVERVIEW_COPY.allPassages =
  GRIMOIRE_OVERVIEW_COPY.allPassages;

const HEADER_CELL =
  "border-line/60 border-b py-1 font-normal text-muted text-xs tracking-wide";

const BODY_CELL = "border-line/25 border-b align-middle";

// Every list of the quest, under its pinned lists, as a table: each row's
// pin, which pins the list after the pinned lists or unpins it, its type's
// glyph, its name, linked to its List page, and its size. On a narrow
// screen the size moves under the name. newList is New list, under the
// table.
function AllPassagesTable({
  passages,
  pins,
  today,
  onPin,
  newPassage,
}: {
  readonly passages: readonly PassageSummary[];
  readonly pins: readonly PassageId[];
  readonly today: LocalDate | undefined;
  readonly onPin: PinChanger;
  readonly newPassage: ReactNode;
}): JSX.Element {
  const headingId = useId();
  const pinned = new Set(pins);
  return (
    <FolioSection aria-labelledby={headingId} container={true}>
      <FolioSectionHeading id={headingId}>
        {COPY.title}{" "}
        <PassageCount className="text-sm">
          {COPY.count(passages.length)}
        </PassageCount>
      </FolioSectionHeading>
      {passages.length > 0 && (
        <table
          className="w-full border-collapse text-base"
          aria-labelledby={headingId}
        >
          <thead>
            <tr>
              <th
                scope="col"
                className={`${HEADER_CELL} w-(--target-size) text-start`}
              >
                <span className="sr-only">{COPY.pinned}</span>
              </th>
              <th scope="col" className={`${HEADER_CELL} w-6 text-start`}>
                <span className="sr-only">{COPY.kind}</span>
              </th>
              <th scope="col" className={`${HEADER_CELL} px-1.5 text-start`}>
                {COPY.name}
              </th>
              <th
                scope="col"
                className={`${HEADER_CELL} @max-folio:hidden px-1.5 text-end`}
              >
                {COPY.size}
              </th>
            </tr>
          </thead>
          <tbody>
            {passages.map((folio) => {
              const { list, href } = folio;
              const size = passageSize(folio, today);
              const isPinned = pinned.has(list.id);
              return (
                <tr key={list.id} data-pinned={isPinned}>
                  <td className={`${BODY_CELL} w-(--target-size)`}>
                    <FolioPin
                      id={list.id}
                      name={list.name}
                      pinned={isPinned}
                      place="all-lists"
                      onPin={onPin}
                    />
                  </td>
                  <td className={`${BODY_CELL} w-6 text-primary`}>
                    <Icon name={`list-${list.type}`} />
                    <span className="sr-only">
                      {PASSAGES_COPY.kinds[list.type]}
                    </span>
                  </td>
                  <th
                    scope="row"
                    className={`${BODY_CELL} px-1.5 text-start font-normal`}
                  >
                    <Link
                      className="inline-flex @max-folio:min-h-8 min-h-(--target-size) pointer-coarse:min-h-(--target-size) items-center @max-folio:pt-1.5 text-foreground no-underline hover:underline"
                      href={href}
                    >
                      <span className="wrap-anywhere">{list.name}</span>
                    </Link>
                    <span className="@max-folio:block hidden @max-folio:pb-1.5 text-muted text-sm">
                      {size}
                    </span>
                  </th>
                  <td
                    className={`${BODY_CELL} @max-folio:hidden whitespace-nowrap px-1.5 text-end text-muted text-sm`}
                  >
                    {size}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="flex flex-wrap items-center justify-end gap-x-3 [&>.notice]:rounded-none [&>.notice]:border-0 [&>.notice]:bg-transparent [&>.notice]:p-0 [&>.notice]:text-muted [&>.notice]:text-sm">
        {newPassage}
      </div>
    </FolioSection>
  );
}

export { AllPassagesTable };
