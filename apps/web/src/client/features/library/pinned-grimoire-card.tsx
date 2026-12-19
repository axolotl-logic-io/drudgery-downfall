"use client";

import type { Route } from "next";
import Link from "next/link";
import { type JSX, useCallback } from "react";
import { GrimoireSeal } from "@/client/features/library/grimoire-seal.tsx";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import {
  ActionsMenu,
  MenuCheck,
  MenuSeparator,
} from "@/client/shared/ui/actions-menu.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import { PinnedCard } from "@/client/shared/ui/pinned-card.tsx";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import {
  type LibraryEntry,
  NO_MOVE_GRIMOIRES,
} from "@/shared/domain/library/library-data.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { LibraryFolio } from "@/shared/presentation/library/library-folios.ts";
import {
  type PassageSummary,
  passageSize,
} from "@/shared/presentation/passages/passage-summary.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

function keepMenuOpen(event: Event): void {
  event.preventDefault();
}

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
  readonly selected: readonly PassageId[] | null;
  readonly shown: readonly PassageSummary[];
  readonly save: (ids: readonly PassageId[] | null) => void;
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
          variant="chip"
          size="sm"
          className="min-w-0"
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
  readonly entry: LibraryEntry;
  readonly folio: LibraryFolio | undefined;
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
  const add =
    first !== undefined &&
    first.essay === undefined &&
    first.zotero === undefined;
  let summary = LIBRARY_COPY.passageCount(passageCount);
  if (first?.list.type === "task") {
    summary = LIBRARY_COPY.taskCount(openTasks);
  }
  const overviewHref: Route = grimoirePath(id);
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
                {passageSize(passage, folio?.today)}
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
            <EditablePassage
              key={list.id}
              view="preview"
              questId={quest.id}
              list={list}
              contents={contents}
              tallies={folio?.tallies}
              today={folio?.today}
              moveGrimoires={NO_MOVE_GRIMOIRES}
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
