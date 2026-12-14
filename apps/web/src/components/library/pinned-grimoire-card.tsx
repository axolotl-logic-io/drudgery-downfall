"use client";

import type { Route } from "next";
import Link from "next/link";
import { type JSX, useCallback } from "react";
import { EditableScroll } from "@/components/editable-scroll.tsx";
import { type FolioList, folioSize } from "@/components/folio-list.ts";
import {
  type LibraryEntry,
  type LibraryFolio,
  NO_MOVE_QUESTS,
} from "@/components/library/library-data.ts";
import { QuestSeal } from "@/components/library/quest-seal.tsx";
import { PinnedCard } from "@/components/pinned-card.tsx";
import {
  ActionsMenu,
  MenuCheck,
  MenuSeparator,
} from "@/components/ui/actions-menu.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import type { QuestId } from "@/ids.ts";
import type { ListId } from "@/lists/list.ts";
import { LIBRARY_COPY } from "@/ui/copy/library.ts";

function keepMenuOpen(event: Event): void {
  event.preventDefault();
}

function PassageChoice({
  id,
  name,
  ids,
  save,
}: {
  readonly id: ListId;
  readonly name: string;
  readonly ids: readonly ListId[];
  readonly save: (ids: readonly ListId[] | null) => void;
}): JSX.Element {
  const toggle = useCallback(
    (checked: boolean): void => {
      if (checked) {
        save([...ids, id]);
      } else {
        save(ids.filter((each) => each !== id));
      }
    },
    [id, ids, save],
  );
  return (
    <MenuCheck
      checked={ids.includes(id)}
      onSelect={keepMenuOpen}
      onCheckedChange={toggle}
    >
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
  readonly folio: LibraryFolio;
  readonly selected: readonly ListId[] | null;
  readonly shown: readonly FolioList[];
  readonly save: (ids: readonly ListId[] | null) => void;
}): JSX.Element {
  const follow = useCallback(
    (checked: boolean): void => {
      if (checked) {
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
    text = LIBRARY_COPY.noPassages;
  }
  let trigger = text;
  if (shown.length !== 1) {
    trigger = LIBRARY_COPY.showing(text);
  }
  return (
    <ActionsMenu
      label={LIBRARY_COPY.shows}
      menu="picker"
      portal={true}
      trigger={
        <Button
          variant="quiet"
          className="min-w-0 max-w-full gap-1 rounded-full border-line border-dashed px-2 py-0 font-body font-normal text-muted text-xs no-underline"
          aria-label={LIBRARY_COPY.showing(text)}
        >
          <span className="truncate">{trigger}</span>
          <Icon name="chevron-down" line="glyph" />
        </Button>
      }
    >
      <MenuCheck
        checked={selected === null}
        onSelect={keepMenuOpen}
        onCheckedChange={follow}
      >
        {LIBRARY_COPY.followsPins}
      </MenuCheck>
      <MenuSeparator />
      {folio.lists.map(({ list }) => (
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
  readonly entry: LibraryEntry;
  readonly folio: LibraryFolio | undefined;
  readonly selected: readonly ListId[] | null;
  readonly shown: readonly FolioList[];
  readonly onPin: (id: QuestId, pinned: boolean) => void;
  readonly onShow: (id: QuestId, lists: readonly ListId[] | null) => void;
}): JSX.Element {
  const { quest, openTasks, listCount } = entry;
  const { id } = quest;
  const save = useCallback(
    (lists: readonly ListId[] | null): void => {
      onShow(id, lists);
    },
    [id, onShow],
  );
  const [first] = shown;
  const add =
    first !== undefined &&
    first.essay === undefined &&
    first.zotero === undefined;
  let summary = LIBRARY_COPY.passageCount(listCount);
  if (first?.list.type === "task") {
    summary = LIBRARY_COPY.taskCount(openTasks);
  }
  const overviewHref: Route = `/quests/${id}`;
  const open = (
    <Link
      href={overviewHref}
      aria-label={LIBRARY_COPY.openNamed(quest.name)}
      className="ms-auto inline-flex min-h-(--target-size) items-center gap-1 hover:underline"
    >
      {LIBRARY_COPY.open}
      <Icon name="chevron-right" line="glyph" />
    </Link>
  );
  return (
    <PinnedCard
      id={id}
      name={quest.name}
      href={overviewHref}
      heading="h3"
      leading={<QuestSeal quest={quest} />}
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
      place="library-card"
      onPin={onPin}
      className="h-full"
    >
      <div className="grid min-w-0 flex-1 @folio:grid-cols-2 grid-cols-1 content-start">
        {shown.map((passage, index) => {
          const { list, href, contents, essay, zotero } = passage;
          let columns = "min-w-0";
          if (shown.length === 1) {
            columns += " col-span-full";
          }
          if (essay !== undefined || zotero !== undefined) {
            return (
              <div key={list.id} className={`${columns} px-3 py-2 text-sm`}>
                <Link
                  href={href}
                  className="inline-flex min-h-(--target-size) items-center font-heading hover:underline"
                >
                  {list.name}
                </Link>
                {LIBRARY_COPY.separator}
                {folioSize(passage, folio?.today)}
              </div>
            );
          }
          let footer: JSX.Element | undefined;
          if (index === 0 && add) {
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
            <EditableScroll
              key={list.id}
              view="preview"
              questId={quest.id}
              list={list}
              contents={contents}
              tallies={folio?.tallies}
              today={folio?.today}
              moveQuests={NO_MOVE_QUESTS}
              heading={shown.length > 1}
              footer={footer}
              className={columns}
            />
          );
        })}
        {!add && (
          <div className="col-span-full flex items-center justify-between gap-2 border-line/35 border-t px-3 text-muted text-xs">
            {summary}
            {open}
          </div>
        )}
      </div>
    </PinnedCard>
  );
}

export { PinnedGrimoireCard };
