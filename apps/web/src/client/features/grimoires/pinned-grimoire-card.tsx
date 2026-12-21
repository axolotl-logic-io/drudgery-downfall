"use client";

import type { Route } from "next";
import Link from "next/link";
import { type JSX, useCallback } from "react";
import { GrimoireSeal } from "@/client/features/grimoires/grimoire-seal.tsx";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import {
  ActionsMenu,
  MenuCheck,
  MenuSeparator,
} from "@/client/shared/ui/actions-menu.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import { PinnedCard } from "@/client/shared/ui/pinned-card.tsx";
import {
  type GrimoireListEntry,
  NO_MOVE_GRIMOIRES,
} from "@/shared/domain/grimoires/grimoire-list.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
import type { GrimoireFolio } from "@/shared/presentation/grimoires/grimoire-folios.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import {
  type PassageSummary,
  passageSize,
} from "@/shared/presentation/passages/passage-summary.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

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
  const add =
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
          <p className="col-span-full px-3 py-2 text-muted text-sm">
            {emptyText}
          </p>
        )}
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
