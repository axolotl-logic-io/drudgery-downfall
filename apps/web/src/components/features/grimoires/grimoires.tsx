"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type JSX,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  pinGrimoireAction,
  placeGrimoirePinAction,
  prepareGrimoiresLifeAction,
  setGrimoirePinPassagesAction,
} from "@/actions/grimoires/grimoire-pin-actions.ts";
import {
  FinderLink,
  FinderRow,
} from "@/components/features/grimoires/finder-results.tsx";
import {
  type GrimoireFolio,
  type GrimoireSearchMatch,
  type GrimoiresProps,
  shownFolios,
} from "@/components/features/grimoires/grimoire-folios.ts";
import { GrimoireMarks } from "@/components/features/grimoires/grimoire-marks.tsx";
import { GrimoireSeal } from "@/components/features/grimoires/grimoire-seal.tsx";
import { takeLeftGrimoire } from "@/components/features/grimoires/left-grimoire.ts";
import { NewGrimoire } from "@/components/features/grimoires/new-grimoire.tsx";
import { PinnedGrimoireCard } from "@/components/features/grimoires/pinned-grimoire-card.tsx";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { PinTable } from "@/components/features/pins/pin-table.tsx";
import { PinnedSection } from "@/components/features/pins/pinned-section.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardBody } from "@/components/ui/card.tsx";
import { FolioSection } from "@/components/ui/folio-section.tsx";
import { FormStatus, Notice } from "@/components/ui/form-message.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { SearchField } from "@/components/ui/search-field.tsx";
import { SearchHighlight } from "@/components/ui/search-highlight.tsx";
import { SectionHead } from "@/components/ui/section-head.tsx";
import { Stack } from "@/components/ui/stack.tsx";
import { Heading } from "@/components/ui/typography.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/grimoire-members.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/grimoires-page.ts";
import type { GrimoireListEntry } from "@/domain/grimoires/grimoire-list.ts";
import type { GrimoirePin } from "@/domain/grimoires/grimoire-pin.ts";
import type { GrimoireId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { PinChange } from "@/domain/passages/passage-pin-layout.ts";
import type { PinActionResult } from "@/domain/pins.ts";
import { useNotification } from "@/hooks/use-notification.ts";
import { usePinSaver } from "@/hooks/use-pin-saver.ts";
import { reportAsyncEventFailure } from "@/shared/browser/async-event.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";
import { grimoirePath } from "@/shared/paths/grimoire-path.ts";
import {
  pinRows,
  withPinChange,
} from "@/shared/rules/passages/passage-pin-layout.ts";

const SEARCH_DELAY_MS = 250;

interface ShowsChange {
  readonly kind: "shows";
  readonly id: GrimoireId;
  readonly passages: readonly PassageId[] | null;
}

function withGrimoiresChange(
  pins: readonly GrimoirePin[],
  change: ShowsChange | PinChange<GrimoireId>,
): readonly GrimoirePin[] {
  if (change.kind === "shows") {
    return pins.map((pin) => {
      if (pin.id === change.id) {
        return { ...pin, shownPassageIds: change.passages };
      }
      return pin;
    });
  }
  const selections = new Map(pins.map((pin) => [pin.id, pin.shownPassageIds]));
  return withPinChange(pins, change).map((pin) => ({
    ...pin,
    shownPassageIds: selections.get(pin.id) ?? null,
  }));
}

function writeGrimoirePin(
  change: PinChange<GrimoireId>,
): Promise<PinActionResult> {
  if (change.kind === "pin") {
    return pinGrimoireAction(change.id, change.pinned);
  }
  return placeGrimoirePinAction(change.id, change.target, change.edge);
}

function GrimoiresBrowse({
  entries,
  savedPins,
  folios,
  preparingLife,
}: {
  readonly entries: readonly GrimoireListEntry[];
  readonly savedPins: readonly GrimoirePin[];
  readonly folios: readonly GrimoireFolio[];
  readonly preparingLife: boolean;
}): JSX.Element {
  const { pins, save, pin, move } = usePinSaver<
    GrimoireId,
    GrimoirePin,
    ShowsChange
  >({
    saved: savedPins,
    reduce: withGrimoiresChange,
    write: writeGrimoirePin,
    place: "grimoires-table",
    failed: GRIMOIRES_PAGE_COPY.failed,
  });
  const [showDeleted, setShowDeleted] = useState<boolean>(false);
  const tableHeadingId = useId();
  const choosePassages = useCallback(
    (id: GrimoireId, passages: readonly PassageId[] | null): void => {
      reportAsyncEventFailure(
        save({ kind: "shows", id, passages }, () =>
          setGrimoirePinPassagesAction(id, passages),
        ),
      );
    },
    [save],
  );
  const toggleDeleted = useCallback((): void => {
    setShowDeleted((shown) => !shown);
  }, []);
  const byId = new Map(entries.map((entry) => [entry.quest.id, entry]));
  const folioById = new Map(folios.map((folio) => [folio.id, folio]));
  const pinById = new Map(pins.map((each) => [each.id, each]));
  const shownById = new Map(
    pins.map(({ id, shownPassageIds }) => [
      id,
      shownFolios(folioById.get(id), shownPassageIds),
    ]),
  );
  const listed = entries.filter(
    ({ quest }) => showDeleted || quest.status !== "deleted",
  );
  let emptyText: string | undefined;
  if (listed.some(({ quest }) => quest.status === "active")) {
    emptyText = GRIMOIRES_PAGE_COPY.emptyPins;
  }
  let deletedLabel: string = GRIMOIRES_PAGE_COPY.showDeleted;
  if (showDeleted) {
    deletedLabel = GRIMOIRES_PAGE_COPY.hideDeleted;
  }
  return (
    <>
      <PinnedSection
        title={GRIMOIRES_PAGE_COPY.pinned}
        empty={emptyText}
        onMove={move}
        tiles={pinRows(pins).flatMap((row) =>
          row.flatMap((id) => {
            const entry = byId.get(id);
            if (entry === undefined) {
              return [];
            }
            const folio = folioById.get(id);
            const selected = pinById.get(id)?.shownPassageIds ?? null;
            const shown = shownById.get(id) ?? [];
            return [
              {
                id,
                label: entry.quest.name,
                paired:
                  row.length === 2 &&
                  row.every((each) => (shownById.get(each)?.length ?? 0) < 2),
                card: (
                  <PinnedGrimoireCard
                    entry={entry}
                    folio={folio}
                    selected={selected}
                    shown={shown}
                    onPin={pin}
                    onShow={choosePassages}
                  />
                ),
              },
            ];
          }),
        )}
      />
      <FolioSection aria-labelledby={tableHeadingId}>
        <SectionHead id={tableHeadingId} title={GRIMOIRES_PAGE_COPY.all} />
        {listed.length === 0 && <Notice>{GRIMOIRES_PAGE_COPY.none}</Notice>}
        <PinTable
          labelledBy={tableHeadingId}
          place="grimoires-table"
          pinned={new Set(pinById.keys())}
          onPin={pin}
          rows={listed.map((entry) => {
            const { quest, resting, passageCount, openTasks, activity } = entry;
            return {
              id: quest.id,
              name: quest.name,
              glyph: <GrimoireSeal quest={quest} resting={resting} />,
              href: grimoirePath(quest.id),
              marks: <GrimoireMarks entry={entry} />,
              shows: GRIMOIRES_PAGE_COPY.contents(
                passageCount,
                openTasks,
                activity,
              ),
              pinnable: quest.status === "active",
            };
          })}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <NewGrimoire disabled={preparingLife} />
          <Button
            variant="link"
            size="sm"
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

function GrimoireSearchResults({
  query,
  entries,
  matches,
}: {
  readonly query: string;
  readonly entries: readonly GrimoireListEntry[];
  readonly matches: readonly GrimoireSearchMatch[];
}): JSX.Element {
  const nameHits = entries.filter(({ quest }) =>
    quest.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  const grimoiresHeadingId = useId();
  const passagesHeadingId = useId();
  const matchHits = matches.reduce(
    (count, match) => count + match.matches.length,
    0,
  );
  return (
    <Stack as="section" aria-label={GRIMOIRES_PAGE_COPY.results} gap={4}>
      {nameHits.length === 0 && matches.length === 0 && (
        <Notice>{GRIMOIRES_PAGE_COPY.noMatches}</Notice>
      )}
      {nameHits.length > 0 && (
        <FolioSection aria-labelledby={grimoiresHeadingId}>
          <SectionHead
            id={grimoiresHeadingId}
            title={GRIMOIRES_PAGE_COPY.grimoires}
            detail={GRIMOIRES_PAGE_COPY.pinCount(nameHits.length)}
          />
          <Card as="div">
            <CardBody padding="dense">
              <ul aria-label={GRIMOIRES_PAGE_COPY.grimoires}>
                {nameHits.map((entry) => (
                  <FinderRow key={entry.quest.id} compact={true}>
                    <GrimoireSeal quest={entry.quest} />
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <FinderLink
                        href={grimoirePath(entry.quest.id)}
                        compact={true}
                      >
                        <SearchHighlight
                          text={entry.quest.name}
                          query={query}
                        />
                      </FinderLink>
                      <GrimoireMarks entry={entry} />
                    </div>
                  </FinderRow>
                ))}
              </ul>
            </CardBody>
          </Card>
        </FolioSection>
      )}
      {matches.length > 0 && (
        <FolioSection aria-labelledby={passagesHeadingId}>
          <SectionHead
            id={passagesHeadingId}
            title={GRIMOIRES_PAGE_COPY.passageMatches}
            detail={
              <>
                {GRIMOIRES_PAGE_COPY.passageCount(matches.length)}
                {GRIMOIRES_PAGE_COPY.separator}
                {GRIMOIRES_PAGE_COPY.matchCount(matchHits)}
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
              tallies,
              moveGrimoires,
            }) => {
              const name = passage?.name ?? folio?.list.name;
              if (name === undefined) {
                return null;
              }
              return (
                <Card key={listId}>
                  <CardBody padding="dense">
                    <Heading as="h3" size="group">
                      <span className="flex flex-wrap items-center gap-x-2">
                        <GrimoireSeal quest={quest} />
                        <Link
                          className="inline-flex min-h-target items-center hover:underline"
                          href={grimoirePath(quest.id)}
                        >
                          {quest.name}
                        </Link>
                        <Icon name="chevron-right" />
                        <Link
                          className="inline-flex min-h-target items-center wrap-anywhere hover:underline"
                          href={grimoirePath(quest.id, listId)}
                        >
                          <SearchHighlight text={name} query={query} />
                        </Link>
                      </span>
                    </Heading>
                    {folio !== undefined && (
                      <EditablePassage
                        key={listId}
                        view="matches"
                        query={query}
                        matches={ids}
                        questId={quest.id}
                        list={folio.list}
                        contents={folio.contents}
                        tallies={tallies}
                        moveGrimoires={moveGrimoires}
                      />
                    )}
                  </CardBody>
                </Card>
              );
            },
          )}
        </FolioSection>
      )}
    </Stack>
  );
}

function Grimoires({
  entries,
  needsLife = false,
  pins,
  folios,
  query,
  matches,
}: GrimoiresProps): JSX.Element {
  const router = useRouter();
  const notify = useNotification();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const [lifePreparationFinished, setLifePreparationFinished] =
    useState<boolean>(false);
  const [refreshingLife, startLifePreparation] = useTransition();
  const [, startSearch] = useTransition();
  const value = draft ?? query;
  const search = value.trim();
  const shouldPrepareLife = needsLife === true && !lifePreparationFinished;
  // The action can resolve before Grimoires renders the new Life card.
  const preparingLife = shouldPrepareLife || refreshingLife;
  let settling: "" | undefined;
  if (preparingLife) {
    settling = "";
  }

  useEffect(() => {
    if (shouldPrepareLife) {
      startLifePreparation(async () => {
        try {
          await prepareGrimoiresLifeAction();
        } catch {
          notify(GRIMOIRES_PAGE_COPY.failed, { error: true });
        } finally {
          setLifePreparationFinished(true);
        }
      });
    }
  }, [shouldPrepareLife, notify]);
  useEffect(() => {
    const left = takeLeftGrimoire();
    if (left !== undefined) {
      notify(GRIMOIRE_MEMBERS_COPY.left(left), { focus: true });
    }
  }, [notify]);
  useEffect(() => {
    function focusSearch(event: globalThis.KeyboardEvent): void {
      const { key, metaKey, ctrlKey, altKey, target } = event;
      if (
        key === GRIMOIRES_PAGE_COPY.shortcut &&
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
  useEffect((): (() => void) | undefined => {
    if (search === query) {
      return undefined;
    }
    const timer = setTimeout(() => {
      let href: string = GRIMOIRES_PATH;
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
    <Stack gap={6} data-settling={settling}>
      <SearchField
        frame="grimoires"
        label={GRIMOIRES_PAGE_COPY.search}
        shortcut={GRIMOIRES_PAGE_COPY.shortcut}
        inputRef={fieldRef}
        value={value}
        onValueChange={setDraft}
      />
      {search !== "" && query !== search && (
        <FormStatus>{GRIMOIRES_PAGE_COPY.searching}</FormStatus>
      )}
      {search !== "" && query === search && (
        <GrimoireSearchResults
          entries={entries}
          matches={matches}
          query={search}
        />
      )}
      {search === "" && (
        <GrimoiresBrowse
          entries={entries}
          savedPins={pins}
          folios={folios}
          preparingLife={preparingLife}
        />
      )}
    </Stack>
  );
}

export { Grimoires };
