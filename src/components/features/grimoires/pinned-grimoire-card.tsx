"use client";

import type { Route } from "next";
import Link from "next/link";
import type { JSX } from "react";
import {
  ActionsMenu,
  MenuCheck,
  MenuSeparator,
} from "@/components/base/actions-menu.tsx";
import { Button } from "@/components/base/button.tsx";
import { EmptyText } from "@/components/base/form-message.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import type { GrimoireFolio } from "@/components/features/grimoires/grimoire-folios.ts";
import { GrimoireSeal } from "@/components/features/grimoires/grimoire-seal.tsx";
import { GrimoireCardTasks } from "@/components/features/passages/grimoire-card-tasks.tsx";
import {
  type PassageSummary,
  passageSize,
} from "@/components/features/passages/passage-summary.ts";
import { PinnedCard } from "@/components/features/pins/pinned-card.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

function PassageChoice({
  id,
  name,
  ids,
  onSave,
}: {
  readonly id: PassageId;
  readonly name: string;
  readonly ids: readonly PassageId[];
  readonly onSave: (ids: readonly PassageId[] | null) => void;
}): JSX.Element {
  function toggle(shouldShow: boolean): void {
    if (shouldShow) {
      onSave([...ids, id]);
    } else {
      onSave(ids.filter((each) => each !== id));
    }
  }
  return (
    <MenuCheck checked={ids.includes(id)} onCheckedChange={toggle}>
      {name}
    </MenuCheck>
  );
}

function ShowsMenu({
  folio,
  selected,
  shown,
  onSave,
}: {
  readonly folio: GrimoireFolio;
  readonly selected: readonly PassageId[] | null;
  readonly shown: readonly PassageSummary[];
  readonly onSave: (ids: readonly PassageId[] | null) => void;
}): JSX.Element {
  function follow(shouldFollowPins: boolean): void {
    if (shouldFollowPins) {
      onSave(null);
    } else {
      onSave([]);
    }
  }
  const ids = shown.map(({ passage }) => passage.id);
  let text = shown.map(({ passage }) => passage.name).join(", ");
  if (text === "") {
    text = GRIMOIRES_PAGE_COPY.noPassages;
  }
  const trigger = shown.length === 1 ? text : GRIMOIRES_PAGE_COPY.showing(text);
  return (
    <ActionsMenu
      label={GRIMOIRES_PAGE_COPY.shows}
      variant="picker"
      portal={true}
      trigger={
        <Button
          variant="chip"
          size="sm"
          className="min-w-0"
          aria-label={GRIMOIRES_PAGE_COPY.showing(text)}
        >
          <span className="truncate">{trigger}</span>
          <Icon name="chevron-down" line="glyph" />
        </Button>
      }
    >
      <MenuCheck checked={selected === null} onCheckedChange={follow}>
        {GRIMOIRES_PAGE_COPY.followsPins}
      </MenuCheck>
      <MenuSeparator />
      {folio.passages.map(({ passage }) => (
        <PassageChoice
          key={passage.id}
          id={passage.id}
          name={passage.name}
          ids={ids}
          onSave={onSave}
        />
      ))}
    </ActionsMenu>
  );
}

function PinnedGrimoireCard({
  entry,
  folio,
  selected,
  shown,
  onPin,
  onShow,
}: {
  readonly entry: GrimoireListEntry;
  readonly folio: GrimoireFolio | undefined;
  readonly selected: readonly PassageId[] | null;
  readonly shown: readonly PassageSummary[];
  readonly onPin: (id: GrimoireId, pinned: boolean) => void;
  readonly onShow: (
    id: GrimoireId,
    passages: readonly PassageId[] | null,
  ) => void;
}): JSX.Element {
  const { grimoire, openTasks, passageCount } = entry;
  const { id } = grimoire;
  function save(passages: readonly PassageId[] | null): void {
    onShow(id, passages);
  }
  const [first] = shown;
  // An editable passage carries the card's summary and link in its own footer.
  const isFirstEditable = first?.content.kind === "list";
  let summary = GRIMOIRES_PAGE_COPY.passageCount(passageCount);
  if (first?.passage.type === "task") {
    summary = GRIMOIRES_PAGE_COPY.taskCount(openTasks);
  }
  let emptyText: string | undefined;
  if (passageCount === 0) {
    emptyText = GRIMOIRES_PAGE_COPY.noPassagesHere;
  } else if (folio !== undefined && shown.length === 0) {
    // The folio brings Shows, and arrives just after a new pin.
    emptyText = GRIMOIRES_PAGE_COPY.noneShown;
  }
  const overviewHref: Route = grimoirePath(id);
  const open = (
    <Link
      href={overviewHref}
      aria-label={GRIMOIRES_PAGE_COPY.openNamed(grimoire.name)}
      className="ms-auto inline-flex min-h-target items-center gap-1 hover:underline"
    >
      {GRIMOIRES_PAGE_COPY.open}
      <Icon name="chevron-right" line="glyph" />
    </Link>
  );
  return (
    <PinnedCard
      id={id}
      name={grimoire.name}
      href={overviewHref}
      as="h3"
      leading={<GrimoireSeal grimoire={grimoire} />}
      details={
        folio !== undefined && (
          <ShowsMenu
            folio={folio}
            selected={selected}
            shown={shown}
            onSave={save}
          />
        )
      }
      place="grimoire-card"
      onPin={onPin}
    >
      <div className="grid min-w-0 flex-1 grid-cols-1 content-start @folio:grid-cols-2">
        {shown.map((shownPassage, index) => {
          const { passage, href, content } = shownPassage;
          const columns = mergeClasses(
            "min-w-0",
            shown.length === 1 && "col-span-full",
          );
          switch (content.kind) {
            case "essay":
            case "zotero":
              return (
                <div
                  key={passage.id}
                  className={mergeClasses(columns, "px-3 py-2 text-sm")}
                >
                  <Link
                    href={href}
                    className="inline-flex min-h-target items-center font-heading hover:underline"
                  >
                    {passage.name}
                  </Link>
                  {GRIMOIRES_PAGE_COPY.separator}
                  {passageSize(shownPassage)}
                </div>
              );
            case "list":
              return (
                <GrimoireCardTasks
                  key={passage.id}
                  label={GRIMOIRES_PAGE_COPY.passageIn(
                    passage.name,
                    grimoire.name,
                  )}
                  grimoireId={grimoire.id}
                  passage={passage}
                  contents={content.contents}
                  tallies={folio?.tallies}
                  heading={shown.length > 1}
                  footer={
                    index === 0 ? (
                      <>
                        {shown.length === 1 && (
                          <span className="text-muted">{summary}</span>
                        )}
                        {open}
                      </>
                    ) : undefined
                  }
                  className={columns}
                />
              );
            default:
              return content satisfies never;
          }
        })}
        {emptyText !== undefined && (
          <div className="col-span-full px-3 py-2 text-sm">
            <EmptyText>{emptyText}</EmptyText>
          </div>
        )}
        {!isFirstEditable && (
          <div className="col-span-full flex items-center justify-between gap-2 border-t border-line-row px-3 text-xs text-muted">
            {summary}
            {open}
          </div>
        )}
      </div>
    </PinnedCard>
  );
}

export { PinnedGrimoireCard };
