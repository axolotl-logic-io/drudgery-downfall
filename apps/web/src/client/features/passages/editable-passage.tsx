"use client";

import type { Route } from "next";
import {
  type ComponentProps,
  type JSX,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { CadenceMenu } from "@/client/features/passages/cadence-menu.tsx";
import { useDateDialogs } from "@/client/features/passages/date-dialogs.tsx";
import type { DateDraft, DatedRow } from "@/client/features/passages/dated.ts";
import {
  type ItemMove,
  useItemMove,
} from "@/client/features/passages/move-item-dialog.tsx";
import {
  editorFor,
  type TallyOf,
  usePassageChanges,
  useTallyCards,
} from "@/client/features/passages/passage-changes.ts";
import { PassageSettings } from "@/client/features/passages/passage-settings.tsx";
import { PinnedPassageCard } from "@/client/features/passages/pinned-passage-card.tsx";
import { SpellDialog } from "@/client/features/passages/spell-composer.tsx";
import {
  TallyCard,
  TallyPreview,
} from "@/client/features/tallies/tally-card.tsx";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { keepFocus } from "@/client/shared/keep-focus.ts";
import { LocalTime } from "@/client/shared/local-time.tsx";
import { MenuAction } from "@/client/shared/ui/actions-menu.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import { EditableListRow } from "@/client/shared/ui/editable-list.tsx";
import { NoticeSlot } from "@/client/shared/ui/notice-slot.tsx";
import { ReorderableList } from "@/client/shared/ui/placement.tsx";
import { useEntry } from "@/client/shared/use-entry.ts";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { isPast, splitPast } from "@/shared/domain/passages/dates.ts";
import { sameText } from "@/shared/domain/passages/passage.ts";
import { holds, shownItems } from "@/shared/domain/passages/passage-filters.ts";
import {
  SPELL_CHANGE,
  SPLIT_PARTS,
  type SpellChange,
  type SpellId,
} from "@/shared/domain/passages/spell.ts";
import type { Cadence, LocalDate } from "@/shared/domain/streaks/streaks.ts";
import type { TallyGrimoire } from "@/shared/domain/tallies/tally.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { DateLeaf } from "@/shared/presentation/dates/date-leaf.tsx";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import {
  PassageEmpty,
  PassageHeader,
  PassageSection,
} from "@/shared/presentation/passages/passage-heading.tsx";
import type { PinChanger } from "@/shared/presentation/passages/passage-summary.ts";
import {
  AddBox,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/shared/presentation/ui/add-box.tsx";
import type { SplitOptions } from "@/shared/presentation/ui/editable-list-contract.ts";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";
import { SearchHighlight } from "@/shared/presentation/ui/search-highlight.tsx";
import { TaskCheck } from "@/shared/presentation/ui/task-check.tsx";

const PREVIEW_SPELLS = 3;

interface PassageData {
  readonly questId: GrimoireId;
  readonly list: Passage;
  readonly contents: readonly Spell[];
  readonly moveGrimoires: readonly MoveGrimoire[];
  readonly tallies?: TallyGrimoire | undefined;
  readonly today?: LocalDate | undefined;
}

type PassageView =
  | { readonly view: "page" }
  | {
      readonly view: "preview";
      readonly heading?: boolean;
      readonly className?: string;
      readonly footer?: ReactNode;
    }
  | {
      readonly view: "matches";
      readonly query: string;
      readonly matches: readonly SpellId[];
    }
  | {
      readonly view: "pinned";
      readonly href: Route;
      readonly onPin: PinChanger;
    };

type PassageProps = PassageData & PassageView;

function withCheck(
  items: readonly Spell[],
  { id, checkedOff }: { readonly id: SpellId; readonly checkedOff: boolean },
): readonly Spell[] {
  return items.map((item) => {
    if (item.id === id) {
      return { ...item, checkedOff };
    }
    return item;
  });
}

type RunChange = (change: SpellChange) => Promise<boolean>;

function SpellRow({
  item,
  list,
  showMove,
  run,
  busy,
  card,
  match,
  compact,
  showNumber,
  dated,
  layout,
  onEdit,
}: {
  readonly item: Spell;
  readonly list: Passage;
  readonly run: RunChange;
  readonly busy: boolean;
  readonly card?: TallyOf | undefined;
  // Text being searched for, marked in the item's text.
  readonly match: string;
  readonly compact: boolean;
  readonly showNumber: boolean;
  // A date's leaf and when it is.
  readonly dated?: DatedRow | undefined;
  readonly layout: "rows" | "cards";
  readonly showMove: ItemMove["show"];
  readonly onEdit: (item: Spell, opener: HTMLElement) => void;
}): JSX.Element {
  const { id, checkedOff } = item;
  const editItem = useCallback(
    (opener: HTMLElement): void => {
      onEdit(item, opener);
    },
    [item, onEdit],
  );
  const openChange = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      editItem(event.currentTarget);
    },
    [editItem],
  );
  const toggle = useCallback(async (): Promise<void> => {
    await run({ kind: "check", id, checkedOff: !checkedOff });
  }, [id, run, checkedOff]);
  const togglePreview = useCallback((): void => {
    reportAsyncEventFailure(toggle());
  }, [toggle]);
  const removeItem = useCallback((): void => {
    reportAsyncEventFailure(run({ kind: "remove", id }));
  }, [id, run]);
  let badge: JSX.Element | undefined;
  if (item.recurring) {
    badge = (
      <span role="img" aria-label={CADENCE_COPY.repeats(item.cadence)}>
        <Icon name="repeat" />
      </span>
    );
  }
  let checked: boolean | undefined;
  let toggleLabel: string = PASSAGES_COPY.checkOff;
  let leading: JSX.Element | undefined;
  if (list.type === "task") {
    checked = checkedOff;
  }
  if (checkedOff) {
    ({ uncheck: toggleLabel } = PASSAGES_COPY);
  }
  const added = list.type === "quick-note" && (
    <span className="block text-muted text-xs">
      <LocalTime dateTime={item.createdAt} detail="day" />
    </span>
  );
  if (dated !== undefined) {
    const { words } = dated;
    leading = (
      <span
        className="date-mark"
        data-today={words.today}
        data-past={words.past}
        data-fresh={dated.fresh}
      >
        <Button
          variant="icon"
          label={DATES_COPY.changeDay(item.text, words)}
          title={DATES_COPY.dialog.changeTitle}
          disabled={busy}
          onClick={openChange}
        >
          <DateLeaf words={words} compact={compact} />
        </Button>
      </span>
    );
  }
  let Tally = TallyCard;
  let dateClass = "block text-muted text-xs";
  let when = dated?.words.when;
  if (compact) {
    Tally = TallyPreview;
    dateClass = "text-end text-muted text-xs";
    when = dated?.words.countdown;
  }
  const detail = (
    <>
      {added}
      {when !== undefined && <span className={dateClass}>{when}</span>}
      {card !== undefined && <Tally {...card} />}
    </>
  );
  let rowTone: "normal" | "past" = "normal";
  if (dated?.words.past === true) {
    rowTone = "past";
  }
  let menuLabel: string | undefined;
  let number: JSX.Element | undefined;
  if (item.taskNumber !== null) {
    menuLabel = PASSAGES_COPY.taskNumber(item.taskNumber);
    if (showNumber) {
      number = (
        <span className="text-muted text-xs">
          {LIBRARY_COPY.taskNumber(item.taskNumber)}
        </span>
      );
    }
  }
  if (compact) {
    return (
      <li className="flex min-w-0 items-center gap-1.5 border-line/35 not-last:border-b">
        {checked !== undefined && (
          <TaskCheck
            compact={true}
            checked={checked}
            disabled={busy}
            label={`${toggleLabel} ${item.text}`}
            onChange={togglePreview}
          />
        )}
        {leading}
        {number}
        <Button
          variant="item"
          className="min-w-0 flex-1"
          data-completed={checkedOff || undefined}
          onClick={openChange}
          disabled={busy}
          aria-haspopup="dialog"
        >
          <span className="wrap-anywhere">
            <SearchHighlight text={item.text} query={match} />
          </span>
        </Button>
        {badge}
        {detail}
      </li>
    );
  }
  // A checked-off task can't be split.
  let split: SplitOptions | undefined;
  if (!checkedOff) {
    split = {
      copy: PASSAGES_COPY.split(list.type),
      maxParts: SPLIT_PARTS.max,
      onSplit: (texts: readonly string[]): Promise<boolean> =>
        run({ kind: "split", id, texts: [...texts] }),
    };
  }
  return (
    <EditableListRow
      id={id}
      text={item.text}
      editor={editorFor(list.type)}
      editLabel={PASSAGES_COPY.editSpell(list.type)}
      onEdit={editItem}
      move={{
        show: (opener: HTMLElement | null): void => {
          showMove(item, opener);
        },
        label: PASSAGES_COPY.move(list.type).menu,
      }}
      afterMove={
        <MenuAction icon="trash" tone="danger" onSelect={removeItem}>
          {PASSAGES_COPY.removeSpell(list.type)}
        </MenuAction>
      }
      actionsLabel={PASSAGES_COPY.actions(list.type)}
      menuLabel={menuLabel}
      checked={checked}
      toggleLabel={toggleLabel}
      onToggle={toggle}
      disabled={busy}
      detail={detail}
      badge={badge}
      leading={leading}
      split={split}
      match={match}
      layout={layout}
      tone={rowTone}
    />
  );
}

type SpellGroup = (
  items: readonly Spell[],
  label: string,
  reorder?: boolean,
) => JSX.Element | null;

function PassageSearch({
  type,
  name,
  entries,
  found,
  entry: { text, problem, inputRef, change, submit, clear },
  search,
  addDate,
  cadence,
  setCadence,
  busy,
}: {
  readonly type: Passage["type"];
  readonly name: string;
  readonly entries: readonly Spell[];
  readonly found: readonly Spell[];
  readonly entry: ReturnType<typeof useEntry>;
  readonly search: string;
  readonly addDate: ReturnType<typeof useDateDialogs>["add"];
  readonly cadence: Cadence | undefined;
  readonly setCadence: (value: Cadence | undefined) => void;
  readonly busy: boolean;
}): JSX.Element {
  const hintId = useId();
  const isDate = type === "date";
  const submitEntry = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      if (isDate) {
        event.preventDefault();
        addDate(search, inputRef.current);
      } else {
        reportAsyncEventFailure(submit(event));
      }
    },
    [addDate, inputRef, isDate, search, submit],
  );
  const clearOnEscape = useCallback(
    (event: KeyboardEvent<HTMLInputElement>): void => {
      if (event.key === "Escape" && text !== "") {
        event.preventDefault();
        clear();
      }
    },
    [clear, text],
  );
  const same = entries.find((item) => sameText(item, search));
  let hint = PASSAGE_PAGE_COPY.hint(type, cadence);
  if (isDate) {
    ({ hint } = DATES_COPY);
    if (search !== "") {
      hint = DATES_COPY.matches(found.length, search);
    }
  } else if (same !== undefined) {
    hint = PASSAGE_PAGE_COPY.already(same.text, same.checkedOff);
  } else if (search !== "") {
    hint = PASSAGE_PAGE_COPY.matches(type, found.length, search, cadence);
  }
  let hintClass = "text-muted";
  if (problem !== undefined) {
    hint = problem;
    hintClass = "font-medium text-danger";
  }
  const field = PASSAGE_PAGE_COPY.searchIn(type, name);
  return (
    <AddBox aria-label={field} onSubmit={submitEntry}>
      <AddBoxRow icon="search" cadence={type === "task"}>
        <AddBoxField
          ref={inputRef}
          type="search"
          aria-label={field}
          aria-describedby={hintId}
          aria-invalid={problem !== undefined || undefined}
          placeholder={PASSAGE_PAGE_COPY.search(type)}
          value={text}
          onChange={change}
          onKeyDown={clearOnEscape}
        />
        {type === "task" && (
          <CadenceMenu
            inAddBox={true}
            cadence={cadence}
            onChange={setCadence}
            inputRef={inputRef}
            disabled={busy}
          />
        )}
        <Button type="submit" disabled={busy}>
          {PASSAGE_PAGE_COPY.add}
        </Button>
      </AddBoxRow>
      <AddBoxHint id={hintId} className={hintClass} aria-live="polite">
        {hint}
      </AddBoxHint>
    </AddBox>
  );
}

function PassageSearchResults({
  found,
  name,
  type,
  today,
  fresh,
  pastOpen,
  setPastOpen,
  group,
  search,
}: {
  readonly found: readonly Spell[];
  readonly name: string;
  readonly type: Passage["type"];
  readonly today: LocalDate | undefined;
  readonly fresh: ReturnType<typeof useDateDialogs>["fresh"];
  readonly pastOpen: boolean;
  readonly setPastOpen: (value: boolean) => void;
  readonly group: SpellGroup;
  readonly search: string;
}): JSX.Element {
  const passageRef = useRef<HTMLDivElement>(null);
  const pastHeadingId = useId();
  useEffect(() => {
    if (fresh !== undefined) {
      passageRef.current
        ?.querySelector('.date-mark[data-fresh="true"]')
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [fresh]);
  const togglePast = useCallback(
    (event: SyntheticEvent<HTMLDetailsElement>): void => {
      setPastOpen(event.currentTarget.open);
    },
    [setPastOpen],
  );
  const isDate = type === "date";
  let datesByDay: ReturnType<typeof splitPast<Spell>> | undefined;
  if (isDate && today !== undefined) {
    datesByDay = splitPast(found, today);
  }
  const open = found.filter(({ checkedOff }) => !checkedOff);
  const done = found.filter(({ checkedOff }) => checkedOff);
  return (
    <>
      {datesByDay !== undefined && (
        <div ref={passageRef}>
          {datesByDay.past.length > 0 && (
            <details
              aria-labelledby={pastHeadingId}
              className="date-past group/past mb-1 border-line/60 border-b border-dashed pb-1"
              open={pastOpen}
              onToggle={togglePast}
            >
              <summary
                data-button="item"
                className="list-none [&::-webkit-details-marker]:hidden"
                id={pastHeadingId}
              >
                <Icon
                  className="group-open/past:rotate-90 motion-safe:transition-transform"
                  name="chevron-right"
                />
                {DATES_COPY.pastCount(datesByDay.past.length)}
              </summary>
              {group(datesByDay.past, DATES_COPY.past)}
            </details>
          )}
          {group(datesByDay.coming, name)}
        </div>
      )}
      {!isDate && group(open, name, true)}
      {found.length === 0 && search !== "" && (
        <PassageEmpty>{PASSAGE_PAGE_COPY.noMatch(type, search)}</PassageEmpty>
      )}
      {!isDate && done.length > 0 && (
        <PassageSection title={PASSAGES_COPY.done} count={done.length}>
          {group(done, PASSAGES_COPY.done)}
        </PassageSection>
      )}
    </>
  );
}

// The Overview card and Library preview show the same open spells with
// different headings and add controls.
function PassageCardSpells({
  card,
  count,
  sectionRef,
  addRef,
  onAdd,
  children,
}: {
  readonly card: PassageData &
    Extract<PassageView, { view: "pinned" | "preview" }>;
  readonly count: number;
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly addRef: RefObject<HTMLButtonElement | null>;
  readonly onAdd: () => void;
  readonly children: ReactNode;
}): JSX.Element {
  const { list } = card;
  const size = GRIMOIRE_OVERVIEW_COPY.passageSize(list.type, count);
  let addLabel = LIBRARY_COPY.addTo(list.name);
  let accessibleLabel: string | undefined;
  if (card.view === "pinned") {
    addLabel = PASSAGES_COPY.addSpell(list.type);
    accessibleLabel = GRIMOIRE_OVERVIEW_COPY.addTo(list.type, list.name);
  }
  const add = (
    <Button
      ref={addRef}
      variant="link"
      icon="plus"
      size="sm"
      aria-label={accessibleLabel}
      aria-haspopup="dialog"
      onClick={onAdd}
    >
      {addLabel}
    </Button>
  );
  if (card.view === "pinned") {
    return (
      <PinnedPassageCard
        list={list}
        href={card.href}
        size={size}
        onPin={card.onPin}
        ref={sectionRef}
      >
        {children}
        <div className="-mx-1.5 flex flex-wrap items-center gap-x-1 border-line/50 border-t text-sm first:border-t-0">
          {add}
        </div>
      </PinnedPassageCard>
    );
  }
  return (
    <>
      <section
        ref={sectionRef}
        tabIndex={-1}
        aria-label={list.name}
        className={`min-w-0 px-3 pt-1 pb-2 ${card.className ?? ""}`}
      >
        {card.heading === true && (
          <h4 className="library-passage-heading font-heading font-semibold text-sm">
            {list.name}
            {list.type === "task" && (
              <>
                {LIBRARY_COPY.separator}
                {size}
              </>
            )}
          </h4>
        )}
        <ul className="min-w-0" aria-label={list.name}>
          {children}
        </ul>
      </section>
      {card.footer !== undefined && (
        <div className="order-last col-span-full flex flex-wrap items-center justify-between gap-x-2 border-line/35 border-t px-3 text-muted text-xs">
          {add}
          {card.footer}
        </div>
      )}
    </>
  );
}

// Overview and the Passage page share the spell groups and their dialogs.
function PassageSpells(props: PassageProps): JSX.Element {
  const { questId, list, contents, moveGrimoires, tallies, today, view } =
    props;
  const { type } = list;
  const isDate = type === "date";
  const preview = view === "preview";
  const showNumber = !(preview && props.heading === true);
  const pinned = view === "pinned" || preview;
  const sectionRef = useRef<HTMLElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const [pastOpen, setPastOpen] = useState(false);
  const [cadence, setCadence] = useState<Cadence>();
  const [itemDialog, setItemDialog] =
    useState<ComponentProps<typeof SpellDialog>["choice"]>();
  const [items, showCheck] = useOptimistic(contents, withCheck);
  const changes = usePassageChanges(questId);
  const { runOn, busy } = changes;
  const tallyCardOf = useTallyCards(questId, tallies, busy);
  let addCadence: Cadence | undefined;
  if (type === "task") {
    addCadence = cadence;
  }
  function add(draft: string): Promise<boolean> {
    if (contents.some((item) => sameText(item, draft))) {
      return Promise.resolve(false);
    }
    return runOn(
      list,
      {
        kind: "add",
        text: draft,
        ...(addCadence !== undefined && { cadence: addCadence }),
      },
      {
        status: PASSAGE_PAGE_COPY.added(draft, list.name),
      },
    );
  }
  const entry = useEntry(editorFor(type).validate, add);
  const { text, inputRef, clear } = entry;
  const savedDate = useCallback(
    ({ day }: DateDraft): void => {
      if (view === "page" && isDate && today !== undefined) {
        clear();
        if (isPast(day, today)) {
          setPastOpen(true);
        }
      }
    },
    [clear, isDate, today, view],
  );
  const {
    add: addDate,
    change: changeDate,
    move: moveDate,
    fresh,
    dialog: dateDialog,
  } = useDateDialogs({ list, contents, today, changes, onSaved: savedDate });
  let fallback: RefObject<HTMLElement | null> = inputRef;
  if (pinned) {
    fallback = addRef;
  }
  const { show: showMove, dialog: moveDialog } = useItemMove({
    questId,
    list,
    quests: moveGrimoires,
    changes,
    toDate: moveDate,
    fallback,
  });
  const run = useCallback(
    (change: SpellChange): Promise<boolean> => {
      if (!pinned || change.kind !== "check") {
        return runOn(list, change);
      }
      keepFocus(sectionRef.current, addRef.current ?? sectionRef.current);
      return runOn(list, change, {
        show: (): void => {
          showCheck(change);
        },
      });
    },
    [list, pinned, runOn, showCheck],
  );
  const place = useCallback(
    (id: string, before: string | undefined): Promise<boolean> => {
      const change = SPELL_CHANGE.safeParse({
        kind: "place",
        id,
        before,
      }).data;
      if (change === undefined) {
        return Promise.resolve(false);
      }
      return run(change);
    },
    [run],
  );
  const startAdding = useCallback((): void => {
    if (isDate) {
      addDate("", addRef.current);
    } else {
      setItemDialog({ kind: "add" });
    }
  }, [addDate, isDate]);
  const editItem = useCallback((item: Spell, opener: HTMLElement): void => {
    setItemDialog({ kind: "edit", item, opener });
  }, []);
  const closeItemDialog = useCallback((): void => {
    setItemDialog(undefined);
  }, []);
  let search = text.trim();
  if (props.view === "matches") {
    search = props.query;
  }
  let layout: "rows" | "cards" = "rows";
  if (type === "tally") {
    layout = "cards";
  }
  const row = useCallback(
    (item: Spell): JSX.Element => {
      let dated: DatedRow | undefined;
      let edit = editItem;
      if (isDate && today !== undefined && item.day !== null) {
        dated = {
          words: dayWords(item.day, today),
          fresh: fresh?.day === item.day && fresh.text === item.text,
        };
        edit = changeDate;
      }
      return (
        <SpellRow
          key={item.id}
          item={item}
          list={list}
          run={run}
          busy={busy}
          dated={dated}
          layout={layout}
          card={tallyCardOf(item)}
          match={search}
          compact={preview}
          showNumber={showNumber}
          showMove={showMove}
          onEdit={edit}
        />
      );
    },
    [
      busy,
      changeDate,
      editItem,
      fresh,
      isDate,
      layout,
      list,
      run,
      search,
      preview,
      showMove,
      showNumber,
      tallyCardOf,
      today,
    ],
  );
  const group = useCallback(
    (
      rows: readonly Spell[],
      label: string,
      reorder = false,
    ): JSX.Element | null => {
      if (rows.length === 0) {
        return null;
      }
      let onMove: typeof place | undefined;
      if (reorder && !isDate && search === "") {
        onMove = place;
      }
      return (
        <ReorderableList
          label={label}
          className="editable-list flex min-w-0 flex-col gap-0 font-body in-[:is(.list-page,.list-section)]:text-base text-sm data-[layout=cards]:grid data-[layout=cards]:grid-cols-editable-cards data-[layout=cards]:gap-3"
          layout={layout}
          onMove={onMove}
        >
          {rows.map(row)}
        </ReorderableList>
      );
    },
    [isDate, layout, place, row, search],
  );
  let body: JSX.Element | null;
  if (props.view === "pinned" || props.view === "preview") {
    const shown = shownItems(list, items, today);
    let spells: ReactNode;
    if (props.view === "pinned") {
      spells = <NoticeSlot>{group(shown, list.name, true)}</NoticeSlot>;
    } else {
      spells = shown.slice(0, PREVIEW_SPELLS).map(row);
    }
    body = (
      <PassageCardSpells
        card={props}
        count={shown.length}
        sectionRef={sectionRef}
        addRef={addRef}
        onAdd={startAdding}
      >
        {spells}
      </PassageCardSpells>
    );
  } else if (props.view === "matches") {
    const matchingIds = new Set(props.matches);
    body = group(
      contents.filter(({ id }) => matchingIds.has(id)),
      list.name,
    );
  } else {
    const found = contents.filter((item) => holds(item, search));
    body = (
      <>
        <PassageSearch
          type={type}
          name={list.name}
          entries={contents}
          found={found}
          entry={entry}
          search={search}
          addDate={addDate}
          cadence={addCadence}
          setCadence={setCadence}
          busy={busy}
        />
        <FolioDivider />
        <PassageSearchResults
          found={found}
          name={list.name}
          type={type}
          today={today}
          fresh={fresh}
          pastOpen={pastOpen}
          setPastOpen={setPastOpen}
          group={group}
          search={search}
        />
      </>
    );
  }
  return (
    <>
      {body}
      {itemDialog !== undefined && (
        <SpellDialog
          choice={itemDialog}
          list={list}
          contents={contents}
          run={runOn}
          fallback={fallback}
          onClose={closeItemDialog}
        />
      )}
      {moveDialog}
      {dateDialog}
    </>
  );
}

function EditablePassage(props: PassageProps): JSX.Element {
  const { list, contents, moveGrimoires, questId } = props;
  if (props.view !== "page") {
    return <PassageSpells {...props} />;
  }
  let count = contents.length;
  if (list.type === "task") {
    count = contents.filter(({ checkedOff }) => !checkedOff).length;
  }
  return (
    <PageWorkspace inset="quest" className="list-page">
      <PassageHeader
        title={list.name}
        count={GRIMOIRE_OVERVIEW_COPY.passageSize(list.type, count)}
        actions={
          <PassageSettings
            questId={questId}
            list={list}
            quests={moveGrimoires}
            count={contents.length}
          />
        }
      />
      {(list.type !== "date" || props.today !== undefined) && (
        <PassageSpells key={String(list.type === "date")} {...props} />
      )}
    </PageWorkspace>
  );
}

export { EditablePassage };
