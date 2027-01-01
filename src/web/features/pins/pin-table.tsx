"use client";

import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { PinTableDialog } from "@/web/features/pins/pin-table-dialog.tsx";
import { FolioPin } from "@/web/features/pins/pinned-card.tsx";

const HEADER_CELL = "border-line-soft border-b py-1 font-normal text-muted text-xs tracking-wide";
const BODY_CELL = "border-line-row border-b align-middle";

interface PinTableRow<Id extends string> {
  readonly id: Id;
  readonly name: string;
  readonly glyph: ReactNode;
  readonly type: string;
  readonly dialog: ReactNode;
  readonly shows: string;
}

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
  const t = useTranslations();
  return (
    <table className="w-full border-collapse text-base" aria-labelledby={labelledBy}>
      <thead>
        <tr>
          <th scope="col" className={mergeClasses(HEADER_CELL, "w-target text-start")}>
            <span className="sr-only">{t("pinTable.pinned")}</span>
          </th>
          <th scope="col" className={mergeClasses(HEADER_CELL, "ps-7.5 pe-1.5 text-start")}>
            {t("pinTable.name")}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, name, glyph, type, dialog, shows }) => {
          const isPinned = pinned.has(id);
          return (
            <tr key={id}>
              <td className={mergeClasses(BODY_CELL, "w-target")}>
                <FolioPin id={id} name={name} pinned={isPinned} place={place} onPin={onPin} />
              </td>
              <th scope="row" className={mergeClasses(BODY_CELL, "pe-1.5 text-start font-normal")}>
                <div className="flex items-center">
                  <span className="w-6 shrink-0 text-primary">
                    {glyph}
                    <span className="sr-only">{`${type} `}</span>
                  </span>
                  <div className="min-w-0 flex-1 ps-1.5">
                    <PinTableDialog name={name}>{dialog}</PinTableDialog>
                    <span className="block pb-1.5 text-sm text-muted">{shows}</span>
                  </div>
                </div>
              </th>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export { PinTable };
