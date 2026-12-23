"use client";

import type { Route } from "next";
import Link from "next/link";
import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { FolioPin } from "@/components/features/pins/pinned-card.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";

const COPY: typeof GRIMOIRE_OVERVIEW_COPY.allPassages =
  GRIMOIRE_OVERVIEW_COPY.allPassages;
const HEADER_CELL =
  "border-line-soft border-b py-1 font-normal text-muted text-xs tracking-wide";
const BODY_CELL = "border-line-row border-b align-middle";
const NAME =
  "inline-flex min-h-target items-center text-foreground no-underline";

// One thing a pin table can pin: its glyph and, for screen readers, the
// type the glyph names; its name, linked to href when it has a page, and
// marks beside the name; and what it shows, under the name. A row that
// can't be pinned has no pin.
interface PinTableRow<Id extends string> {
  readonly id: Id;
  readonly name: string;
  readonly glyph: ReactNode;
  readonly type?: string | undefined;
  readonly href?: Route | undefined;
  readonly marks?: ReactNode;
  readonly shows?: string | undefined;
  readonly pinnable?: boolean | undefined;
}

// Everything a page can pin, under its pinned cards, as a table: each
// row's pin, which pins it after the pinned cards or unpins it, its glyph
// and its name.
function PinTable<Id extends string>({
  rows,
  pinned,
  place,
  labelledBy,
  onPin,
}: {
  readonly rows: readonly PinTableRow<Id>[];
  readonly pinned: ReadonlySet<Id>;
  readonly place: string;
  readonly labelledBy: string;
  readonly onPin: (id: Id, pinned: boolean) => void;
}): JSX.Element {
  return (
    <table
      className="w-full border-collapse text-base"
      aria-labelledby={labelledBy}
    >
      <thead>
        <tr>
          <th
            scope="col"
            className={mergeClasses(HEADER_CELL, "w-target text-start")}
          >
            <span className="sr-only">{COPY.pinned}</span>
          </th>
          <th
            scope="col"
            className={mergeClasses(HEADER_CELL, "w-6 text-start")}
          >
            <span className="sr-only">{COPY.kind}</span>
          </th>
          <th
            scope="col"
            className={mergeClasses(HEADER_CELL, "px-1.5 text-start")}
          >
            {COPY.name}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, name, glyph, type, href, marks, shows, pinnable }) => {
          const isPinned = pinned.has(id);
          let title = (
            <span className={mergeClasses(NAME, "wrap-anywhere")}>{name}</span>
          );
          if (href !== undefined) {
            title = (
              <Link
                className={mergeClasses(NAME, "hover:underline")}
                href={href}
              >
                <span className="wrap-anywhere">{name}</span>
              </Link>
            );
          }
          return (
            <tr key={id} data-pinned={isPinned}>
              <td className={mergeClasses(BODY_CELL, "w-target")}>
                {pinnable !== false && (
                  <FolioPin
                    id={id}
                    name={name}
                    pinned={isPinned}
                    place={place}
                    onPin={onPin}
                  />
                )}
              </td>
              <td className={mergeClasses(BODY_CELL, "w-6 text-primary")}>
                {glyph}
                {type !== undefined && <span className="sr-only">{type}</span>}
              </td>
              <th
                scope="row"
                className={mergeClasses(
                  BODY_CELL,
                  "px-1.5 text-start font-normal",
                )}
              >
                {marks === undefined && title}
                {marks !== undefined && (
                  <span className="flex flex-wrap items-center gap-x-2">
                    {title}
                    {marks}
                  </span>
                )}
                {shows !== undefined && (
                  <span className="block pb-1.5 text-sm text-muted">
                    {shows}
                  </span>
                )}
              </th>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export { PinTable };
