"use client";

import type { Route } from "next";
import { type JSX, useCallback, useId, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { Icon } from "@/components/base/icon.tsx";
import type { PinChanger } from "@/components/features/passages/passage-summary.ts";
import { PinnedPassageCard } from "@/components/features/passages/pinned-passage-card.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { ZoteroReferenceSummary } from "@/domain/features/zotero/zotero-passage.ts";
import { REFERENCE_LIST, REFERENCE_ROW } from "./reference-classes.ts";
import { ReferenceEntry } from "./reference-entry.tsx";
import { splitReferences } from "./reference-view.ts";

const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;

function PinnedZoteroReferences({
  list,
  references,
  href,
  onPin,
}: {
  readonly list: Passage;
  readonly references: readonly ZoteroReferenceSummary[];
  readonly href: Route;
  readonly onPin: PinChanger;
}): JSX.Element {
  const buriedId = useId();
  const [expanded, setExpanded] = useState(false);
  const toggle = useCallback((): void => {
    setExpanded((shown) => !shown);
  }, []);
  const { open, buried } = splitReferences(references);
  function rows(
    label: string,
    entries: readonly ZoteroReferenceSummary[],
  ): JSX.Element {
    return (
      <ul aria-label={label} className={REFERENCE_LIST}>
        {entries.map(({ id, entry }) => (
          <li key={id} className={REFERENCE_ROW}>
            <ReferenceEntry entry={entry} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <PinnedPassageCard
      list={list}
      href={href}
      size={COPY.count(open.length)}
      onPin={onPin}
    >
      {references.length === 0 && (
        <p className="py-2 text-sm text-muted">{COPY.pinnedEmpty}</p>
      )}
      {open.length > 0 && rows(list.name, open)}
      {buried.length > 0 && (
        <>
          <div className="-mx-1.5 flex flex-wrap items-center gap-x-1 border-t border-line/50 text-sm first:border-t-0">
            <Button
              variant="chip"
              size="sm"
              className="group ms-auto"
              aria-expanded={expanded}
              aria-controls={buriedId}
              onClick={toggle}
            >
              <Icon
                className="group-aria-expanded:rotate-90"
                name="chevron-right"
              />
              {GRIMOIRE_OVERVIEW_COPY.pinned.buried(buried.length)}
            </Button>
          </div>
          <div
            id={buriedId}
            className="border-t border-line/30 py-1"
            hidden={expanded === false}
          >
            {rows(COPY.buried, buried)}
          </div>
        </>
      )}
    </PinnedPassageCard>
  );
}

export { PinnedZoteroReferences };
