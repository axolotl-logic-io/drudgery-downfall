"use client";

import type { Route } from "next";
import Link from "next/link";
import { type JSX, useCallback } from "react";
import {
  ActionsMenu,
  MenuCheck,
  MenuSeparator,
} from "@/components/base/actions-menu.tsx";
import { Button } from "@/components/base/button.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import type { GrimoireFolio } from "@/components/features/grimoires/grimoire-folios.ts";
import { GrimoireSeal } from "@/components/features/grimoires/grimoire-seal.tsx";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import {
  type PassageSummary,
  passageSize,
} from "@/components/features/passages/passage-summary.ts";
import { PinnedCard } from "@/components/features/pins/pinned-card.tsx";
import { NO_MOVE_GRIMOIRES } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

function PassageChoice({
  id,
  name,
  ids,
  save,
}: {
  readonly id: PassageId;
  readonly name: string;
  readonly ids: readonly PassageId[];
  readonly save: (ids: readonly PassageId[] | null) => void;
}): JSX.Element {
  const toggle = useCallback(
    (shouldShow: boolean): void => {
      if (shouldShow) {
        save([...ids, id]);
      } else {
        save(ids.filter((each) => each !== id));
      }
    },
    [id, ids, save],
  );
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
  save,
}: {
  readonly folio: GrimoireFolio;
  readonly selected: readonly PassageId[] | null;
  readonly shown: readonly PassageSummary[];
  readonly save: (ids: readonly PassageId[] | null) => void;
}): JSX.Element {
  const follow = useCallback(
    (shouldFollowPins: boolean): void => {
      if (shouldFollowPins) {
        save(null);
      } else {
        save([]);
      }
    },
    [save],
  );
  const ids = shown.map(({ list }) => list.id);
  let text = shown.map(({ list }) => list.name).join(", ");
  if (text === "") {
    text = GRIMOIRES_PAGE_COPY.noPassages;
  }
  let trigger = text;
  if (shown.length !== 1) {
    trigger = GRIMOIRES_PAGE_COPY.showing(text);
  }
  return (
    <ActionsMenu
      label={GRIMOIRES_PAGE_COPY.shows}
      menu="picker"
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
      {folio.passages.map(({ list }) => (
        <PassageChoice
          key={list.id}
          id={list.id}
          name={list.name}
          ids={ids}
          save={save}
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
  const { quest, openTasks, passageCount } = entry;
  const { id } = quest;
  const save = useCallback(
    (passages: readonly PassageId[] | null): void => {
      onShow(id, passages);
    },
    [id, onShow],
  );
  const [first] = shown;
  // An editable passage carries the card's summary and link in its own footer.
  const isFirstEditable =
    first !== undefined &&
    first.essay === undefined &&
    first.zotero === undefined;
  let summary = GRIMOIRES_PAGE_COPY.passageCount(passageCount);
  if (first?.list.type === "task") {
    summary = GRIMOIRES_PAGE_COPY.taskCount(openTasks);
  }
  let emptyText: string = GRIMOIRES_PAGE_COPY.noneShown;
  if (passageCount === 0) {
    emptyText = GRIMOIRES_PAGE_COPY.noPassagesHere;
  }
  const overviewHref: Route = grimoirePath(id);
  const open = (
    <Link
      href={overviewHref}
      aria-label={GRIMOIRES_PAGE_COPY.openNamed(quest.name)}
      className="ms-auto inline-flex min-h-target items-center gap-1 hover:underline"
    >
      {GRIMOIRES_PAGE_COPY.open}
      <Icon name="chevron-right" line="glyph" />
    </Link>
  );
  return (
    <PinnedCard
      id={id}
      name={quest.name}
      href={overviewHref}
      heading="h3"
      leading={<GrimoireSeal quest={quest} />}
      details={
        folio !== undefined && (
          <ShowsMenu
            folio={folio}
            selected={selected}
            shown={shown}
            save={save}
          />
        )
      }
      place="grimoire-card"
      onPin={onPin}
    >
      <div className="grid min-w-0 flex-1 grid-cols-1 content-start @folio:grid-cols-2">
        {shown.map((passage, index) => {
          const { list, href, contents, essay, zotero } = passage;
          const columns = mergeClasses(
            "min-w-0",
            shown.length === 1 && "col-span-full",
          );
          if (essay !== undefined || zotero !== undefined) {
            return (
              <div
                key={list.id}
                className={mergeClasses(columns, "px-3 py-2 text-sm")}
              >
                <Link
                  href={href}
                  className="inline-flex min-h-target items-center font-heading hover:underline"
                >
                  {list.name}
                </Link>
                {GRIMOIRES_PAGE_COPY.separator}
                {passageSize(passage)}
              </div>
            );
          }
          let footer: JSX.Element | undefined;
          if (index === 0 && isFirstEditable) {
            footer = (
              <>
                {shown.length === 1 && (
                  <span className="text-muted">{summary}</span>
                )}
                {open}
              </>
            );
          }
          return (
            <EditablePassage
              key={list.id}
              view="grimoires"
              label={GRIMOIRES_PAGE_COPY.passageIn(list.name, quest.name)}
              questId={quest.id}
              list={list}
              contents={contents}
              tallies={folio?.tallies}
              moveGrimoires={NO_MOVE_GRIMOIRES}
              heading={shown.length > 1}
              footer={footer}
              className={columns}
            />
          );
        })}
        {shown.length === 0 && (
          <p className="col-span-full px-3 py-2 text-sm text-muted">
            {emptyText}
          </p>
        )}
        {!isFirstEditable && (
          <div className="col-span-full flex items-center justify-between gap-2 border-t border-line/35 px-3 text-xs text-muted">
            {summary}
            {open}
          </div>
        )}
      </div>
    </PinnedCard>
  );
}

export { PinnedGrimoireCard };
