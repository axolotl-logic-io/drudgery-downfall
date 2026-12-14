"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type JSX,
  type ReactNode,
  startTransition,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  pinLibraryQuestAction,
  placeLibraryPinAction,
  prepareLibraryLifeAction,
  setLibraryPinListsAction,
} from "@/actions/library/library-pin-actions.ts";
import { reportAsyncEventFailure } from "@/components/async-event.ts";
import { EditableScroll } from "@/components/editable-scroll.tsx";
import { takeLeftQuest } from "@/components/left-quest.ts";
import { LibraryCard } from "@/components/library/library-card.tsx";
import {
  type LibraryEntry,
  type LibraryFolio,
  type LibraryMatch,
  shownFolios,
} from "@/components/library/library-data.ts";
import {
  GrimoireMarks,
  LibraryRows,
} from "@/components/library/library-rows.tsx";
import { QuestSeal } from "@/components/library/quest-seal.tsx";
import { NewQuest } from "@/components/new-quest.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card } from "@/components/ui/card.tsx";
import { FinderLink, FinderRow } from "@/components/ui/finder-results.tsx";
import { FolioSection } from "@/components/ui/folio-section.tsx";
import { FormStatus, Notice } from "@/components/ui/form-message.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { PinnedTile, PinnedTiles } from "@/components/ui/pinned-tiles.tsx";
import { SearchField } from "@/components/ui/search-field.tsx";
import { SearchHighlight } from "@/components/ui/search-highlight.tsx";
import { Heading } from "@/components/ui/typography.tsx";
import { useNotification } from "@/components/ui/use-notification.ts";
import { QUEST_ID, type QuestId } from "@/ids.ts";
import type { LibraryPin } from "@/library/library-pin-reads.ts";
import type { ListId } from "@/lists/list.ts";
import {
  type PinEdge,
  pinRows,
  withPinChange,
} from "@/lists/list-pin-layout.ts";
import type { LibraryPinActionResult } from "@/shared/contracts/library-pins.ts";
import { LIBRARY_COPY } from "@/ui/copy/library.ts";
import { QUEST_MEMBERS_COPY } from "@/ui/copy/quest-members.ts";

const SEARCH_DELAY_MS = 250;
type Arrangement = Parameters<typeof withPinChange<QuestId>>[1];
type LibraryChange =
  | Arrangement
  | {
      readonly kind: "shows";
      readonly id: QuestId;
      readonly lists: readonly ListId[] | null;
    };

function withLibraryChange(
  pins: readonly LibraryPin[],
  change: LibraryChange,
): readonly LibraryPin[] {
  if (change.kind === "shows") {
    return pins.map((pin) => {
      if (pin.id === change.id) {
        return { ...pin, shownListIds: change.lists };
      }
      return pin;
    });
  }
  const selections = new Map(pins.map((pin) => [pin.id, pin.shownListIds]));
  return withPinChange(pins, change).map((pin) => ({
    ...pin,
    shownListIds: selections.get(pin.id) ?? null,
  }));
}

function SectionHead({
  id,
  title,
  detail,
}: {
  readonly id: string;
  readonly title: string;
  readonly detail: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 after:min-w-4 after:flex-1 after:self-center after:border-line/60 after:border-t">
      <h2 className="font-heading font-semibold text-base" id={id}>
        {title}
      </h2>
      <span className="text-muted text-xs">{detail}</span>
    </div>
  );
}

function LibraryBrowse({
  entries,
  savedPins,
  folios,
  preparingLife,
}: {
  readonly entries: readonly LibraryEntry[];
  readonly savedPins: readonly LibraryPin[];
  readonly folios: readonly LibraryFolio[];
  readonly preparingLife: boolean;
}): JSX.Element {
  const [pins, changePins] = useOptimistic(savedPins, withLibraryChange);
  const [showDeleted, setShowDeleted] = useState<boolean>(false);
  const notify = useNotification();
  const pinnedHeadingId = useId();
  const tableHeadingId = useId();
  const pinFocusRef = useRef<QuestId | undefined>(undefined);
  useLayoutEffect(() => {
    const id = pinFocusRef.current;
    if (id === undefined || pins.some((each) => each.id === id)) {
      return;
    }
    pinFocusRef.current = undefined;
    if (document.activeElement === document.body) {
      document
        .querySelector<HTMLButtonElement>(
          `[data-place="library-table"][data-pin-toggle="${id}"]`,
        )
        ?.focus();
    }
  });
  const save = useCallback(
    (
      change: LibraryChange,
      write: () => Promise<LibraryPinActionResult>,
    ): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        notify(undefined);
        startTransition(async () => {
          changePins(change);
          try {
            const result = await write();
            if (!result.ok) {
              notify(result.message ?? LIBRARY_COPY.failed, { error: true });
            }
            resolve(result.ok);
          } catch {
            notify(LIBRARY_COPY.failed, { error: true });
            resolve(false);
          }
        });
      }),
    [changePins, notify],
  );
  const pin = useCallback(
    (id: QuestId, pinned: boolean): void => {
      reportAsyncEventFailure(
        save({ kind: "pin", id, pinned }, () =>
          pinLibraryQuestAction(id, pinned),
        ),
      );
    },
    [save],
  );
  const unpinFromCard = useCallback(
    (id: QuestId): void => {
      pinFocusRef.current = id;
      pin(id, false);
    },
    [pin],
  );
  const choosePassages = useCallback(
    (id: QuestId, lists: readonly ListId[] | null): void => {
      reportAsyncEventFailure(
        save({ kind: "shows", id, lists }, () =>
          setLibraryPinListsAction(id, lists),
        ),
      );
    },
    [save],
  );
  const toggleDeleted = useCallback((): void => {
    setShowDeleted((shown) => !shown);
  }, []);
  const move = useCallback(
    (
      id: string,
      target: string | undefined,
      edge?: PinEdge,
    ): Promise<boolean> => {
      const source = QUEST_ID.safeParse(id).data;
      const destination = QUEST_ID.optional().safeParse(target);
      if (source === undefined || !destination.success) {
        return Promise.resolve(false);
      }
      return save(
        { kind: "move", id: source, target: destination.data, edge },
        () => placeLibraryPinAction(source, destination.data, edge),
      );
    },
    [save],
  );
  const byId = new Map(entries.map((entry) => [entry.quest.id, entry]));
  const folioById = new Map(folios.map((folio) => [folio.id, folio]));
  const pinById = new Map(pins.map((each) => [each.id, each]));
  const shownById = new Map(
    pins.map(({ id, shownListIds }) => [
      id,
      shownFolios(folioById.get(id), shownListIds),
    ]),
  );
  let deletedLabel: string = LIBRARY_COPY.showDeleted;
  if (showDeleted) {
    deletedLabel = LIBRARY_COPY.hideDeleted;
  }
  return (
    <>
      <FolioSection aria-labelledby={pinnedHeadingId} className="gap-2">
        <SectionHead
          id={pinnedHeadingId}
          title={LIBRARY_COPY.pinned}
          detail={
            <>
              {LIBRARY_COPY.pinCount(pins.length)}
              {pins.length > 1 && (
                <>
                  {LIBRARY_COPY.separator}
                  {LIBRARY_COPY.drag}
                </>
              )}
            </>
          }
        />
        {pins.length === 0 && <Notice>{LIBRARY_COPY.emptyPins}</Notice>}
        {pins.length > 0 && (
          <PinnedTiles
            label={LIBRARY_COPY.pinned}
            onMove={move}
            className="items-stretch"
          >
            {pinRows(pins).flatMap((row) =>
              row.map((id) => {
                const entry = byId.get(id);
                if (entry === undefined) {
                  return null;
                }
                const folio = folioById.get(id);
                const selected = pinById.get(id)?.shownListIds ?? null;
                const shown = shownById.get(id) ?? [];
                return (
                  <PinnedTile
                    key={id}
                    id={id}
                    tileLabel={entry.quest.name}
                    paired={
                      row.length === 2 &&
                      row.every(
                        (each) => (shownById.get(each)?.length ?? 0) < 2,
                      )
                    }
                  >
                    <LibraryCard
                      entry={entry}
                      folio={folio}
                      selected={selected}
                      shown={shown}
                      onUnpin={unpinFromCard}
                      onShow={choosePassages}
                    />
                  </PinnedTile>
                );
              }),
            )}
          </PinnedTiles>
        )}
      </FolioSection>
      <FolioSection aria-labelledby={tableHeadingId} className="gap-2">
        <SectionHead
          id={tableHeadingId}
          title={LIBRARY_COPY.all}
          detail={LIBRARY_COPY.sorted}
        />
        <LibraryRows
          headingId={tableHeadingId}
          entries={entries.filter(
            ({ quest }) => showDeleted || quest.status !== "deleted",
          )}
          pinned={new Set(pinById.keys())}
          onPin={pin}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <NewQuest disabled={preparingLife} />
          <Button
            variant="quiet"
            className="px-0 font-body font-normal text-muted text-xs"
            onClick={toggleDeleted}
            aria-expanded={showDeleted}
          >
            {deletedLabel}
          </Button>
        </div>
      </FolioSection>
    </>
  );
}

function LibraryResults({
  query,
  entries,
  matches,
}: {
  readonly query: string;
  readonly entries: readonly LibraryEntry[];
  readonly matches: readonly LibraryMatch[];
}): JSX.Element {
  const nameHits = entries.filter(({ quest }) =>
    quest.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  const grimoiresHeadingId = useId();
  const passagesHeadingId = useId();
  const spellHits = matches.reduce(
    (count, match) => count + match.matches.length,
    0,
  );
  return (
    <FolioSection aria-label={LIBRARY_COPY.results} className="gap-4">
      {nameHits.length === 0 && matches.length === 0 && (
        <Notice>{LIBRARY_COPY.noMatches}</Notice>
      )}
      {nameHits.length > 0 && (
        <section
          aria-labelledby={grimoiresHeadingId}
          className="flex flex-col gap-2"
        >
          <SectionHead
            id={grimoiresHeadingId}
            title={LIBRARY_COPY.grimoires}
            detail={LIBRARY_COPY.pinCount(nameHits.length)}
          />
          <Card as="div" className="px-3 py-1">
            <ul aria-label={LIBRARY_COPY.grimoires}>
              {nameHits.map((entry) => (
                <FinderRow key={entry.quest.id} compact={true}>
                  <QuestSeal quest={entry.quest} />
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <FinderLink
                      href={`/quests/${entry.quest.id}`}
                      compact={true}
                    >
                      <SearchHighlight text={entry.quest.name} query={query} />
                    </FinderLink>
                    <GrimoireMarks entry={entry} />
                  </div>
                </FinderRow>
              ))}
            </ul>
          </Card>
        </section>
      )}
      {matches.length > 0 && (
        <section
          aria-labelledby={passagesHeadingId}
          className="flex flex-col gap-2"
        >
          <SectionHead
            id={passagesHeadingId}
            title={LIBRARY_COPY.passageMatches}
            detail={
              <>
                {LIBRARY_COPY.passageCount(matches.length)}
                {LIBRARY_COPY.separator}
                {LIBRARY_COPY.spellCount(spellHits)}
              </>
            }
          />
          {matches.map(
            ({
              quest,
              listId,
              passage,
              folio,
              matches: ids,
              today,
              tallies,
              moveQuests,
            }) => {
              const name = passage?.name ?? folio?.list.name;
              if (name === undefined) {
                return null;
              }
              return (
                <Card key={listId} className="px-3 py-1">
                  <h3 className="flex flex-wrap items-center gap-x-2 font-heading font-semibold text-sm">
                    <QuestSeal quest={quest} />
                    <Link
                      className="inline-flex min-h-(--target-size) items-center hover:underline"
                      href={`/quests/${quest.id}`}
                    >
                      {quest.name}
                    </Link>
                    <Icon name="chevron-right" />
                    <Link
                      className="wrap-anywhere inline-flex min-h-(--target-size) items-center hover:underline"
                      href={`/quests/${quest.id}?section=${listId}`}
                    >
                      <SearchHighlight text={name} query={query} />
                    </Link>
                  </h3>
                  {folio !== undefined && (
                    <EditableScroll
                      key={listId}
                      view="matches"
                      query={query}
                      matches={ids}
                      questId={quest.id}
                      list={folio.list}
                      contents={folio.contents}
                      today={today}
                      tallies={tallies}
                      moveQuests={moveQuests}
                    />
                  )}
                </Card>
              );
            },
          )}
        </section>
      )}
    </FolioSection>
  );
}

function Library({
  entries,
  spellCount,
  needsLife = false,
  pins,
  folios,
  query,
  matches,
}: {
  readonly entries: readonly LibraryEntry[];
  readonly spellCount: number;
  readonly needsLife?: boolean;
  readonly pins: readonly LibraryPin[];
  readonly folios: readonly LibraryFolio[];
  readonly query: string;
  readonly matches: readonly LibraryMatch[];
}): JSX.Element {
  const router = useRouter();
  const notify = useNotification();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const [lifePrepared, setLifePrepared] = useState<boolean>(false);
  const [, startSearch] = useTransition();
  const value = draft ?? query;
  const search = value.trim();
  const preparingLife = needsLife === true && !lifePrepared;
  let settling: "" | undefined;
  if (preparingLife) {
    settling = "";
  }

  useEffect(() => {
    if (preparingLife) {
      startTransition(async () => {
        try {
          await prepareLibraryLifeAction();
        } catch {
          notify(LIBRARY_COPY.failed, { error: true });
        } finally {
          setLifePrepared(true);
        }
      });
    }
  }, [preparingLife, notify]);
  useEffect(() => {
    const left = takeLeftQuest();
    if (left !== undefined) {
      notify(QUEST_MEMBERS_COPY.left(left), { focus: true });
    }
  }, [notify]);
  useEffect(() => {
    function focusSearch(event: globalThis.KeyboardEvent): void {
      const { key, metaKey, ctrlKey, altKey, target } = event;
      if (
        key === LIBRARY_COPY.shortcut &&
        !metaKey &&
        !ctrlKey &&
        !altKey &&
        target instanceof HTMLElement &&
        !target.isContentEditable &&
        !target.matches("input, textarea, select") &&
        target.closest("[role=dialog]") === null
      ) {
        event.preventDefault();
        fieldRef.current?.focus();
      }
    }
    document.addEventListener("keydown", focusSearch);
    return (): void => {
      document.removeEventListener("keydown", focusSearch);
    };
  }, []);
  useEffect(() => {
    if (search === query) {
      return;
    }
    const timer = setTimeout(() => {
      let href = "/quests";
      if (search !== "") {
        href += `?q=${encodeURIComponent(search)}`;
      }
      startSearch(() => {
        router.replace(href, { scroll: false });
      });
    }, SEARCH_DELAY_MS);
    return (): void => {
      clearTimeout(timer);
    };
  }, [query, router, search]);
  return (
    <div
      className="library-workspace flex min-w-0 flex-col gap-5"
      data-settling={settling}
    >
      <header>
        <Heading size="page" className="leading-tight">
          {LIBRARY_COPY.name}
        </Heading>
        <p className="text-muted text-xs">
          {LIBRARY_COPY.summary(
            entries.filter(({ quest }) => quest.status === "active").length,
            spellCount,
          )}
        </p>
      </header>
      <SearchField
        frame="library"
        label={LIBRARY_COPY.search}
        shortcut={LIBRARY_COPY.shortcut}
        inputRef={fieldRef}
        value={value}
        onValueChange={setDraft}
      />
      {search !== "" && query !== search && (
        <FormStatus>{LIBRARY_COPY.searching}</FormStatus>
      )}
      {search !== "" && query === search && (
        <LibraryResults entries={entries} matches={matches} query={search} />
      )}
      {search === "" && (
        <LibraryBrowse
          entries={entries}
          savedPins={pins}
          folios={folios}
          preparingLife={preparingLife}
        />
      )}
    </div>
  );
}

export { Library };
