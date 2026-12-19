"use client";

import type { Route } from "next";
import Link from "next/link";
import type { ComponentProps, JSX } from "react";
import { FolioPin } from "@/client/shared/ui/pinned-card.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

const COPY: typeof GRIMOIRE_OVERVIEW_COPY.allPassages =
  GRIMOIRE_OVERVIEW_COPY.allPassages;
const NAME =
  "inline-flex @max-folio:min-h-8 min-h-(--target-size) pointer-coarse:min-h-(--target-size) items-center @max-folio:pt-1.5 text-foreground no-underline";

// One thing a pin table can pin: its glyph and the type the glyph names,
// its name, linked to href when it has a page, what it shows, and its size.
interface PinTableRow<Id extends string> {
  readonly id: Id;
  readonly name: string;
  readonly icon: ComponentProps<typeof Icon>["name"];
  readonly type: string;
  readonly href?: Route | undefined;
  readonly shows?: string | undefined;
  readonly size: string;
}

// Everything a page can pin, under its pinned cards, as a table: each
// row's pin, which pins it after the pinned cards or unpins it, its glyph,
// its name and its size. On a narrow screen the size moves under the name.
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
        <tr className="[&>th]:border-line/60 [&>th]:border-b [&>th]:py-1 [&>th]:text-start [&>th]:font-normal [&>th]:text-muted [&>th]:text-xs [&>th]:tracking-wide">
          <th scope="col" className="w-(--target-size)">
            <span className="sr-only">{COPY.pinned}</span>
          </th>
          <th scope="col" className="w-6">
            <span className="sr-only">{COPY.kind}</span>
          </th>
          <th scope="col" className="px-1.5">
            {COPY.name}
          </th>
          <th scope="col" className="@max-folio:hidden px-1.5 text-end!">
            {COPY.size}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, name, icon, type, href, shows, size }) => {
          const isPinned = pinned.has(id);
          let title = <span className={`${NAME} wrap-anywhere`}>{name}</span>;
          if (href !== undefined) {
            title = (
              <Link className={`${NAME} hover:underline`} href={href}>
                <span className="wrap-anywhere">{name}</span>
              </Link>
            );
          }
          return (
            <tr
              key={id}
              className="[&>td]:border-line/25 [&>td]:border-b [&>td]:align-middle [&>th]:border-line/25 [&>th]:border-b [&>th]:align-middle"
              data-pinned={isPinned}
            >
              <td className="w-(--target-size)">
                <FolioPin
                  id={id}
                  name={name}
                  pinned={isPinned}
                  place={place}
                  onPin={onPin}
                />
              </td>
              <td className="w-6 text-primary">
                <Icon name={icon} />
                <span className="sr-only">{type}</span>
              </td>
              <th scope="row" className="px-1.5 text-start font-normal">
                {title}
                {shows !== undefined && (
                  <span className="block pb-1.5 text-muted text-sm">
                    {shows}
                  </span>
                )}
                <span className="@max-folio:block hidden @max-folio:pb-1.5 text-muted text-sm">
                  {size}
                </span>
              </th>
              <td className="@max-folio:hidden whitespace-nowrap px-1.5 text-end text-muted text-sm">
                {size}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export { PinTable };
