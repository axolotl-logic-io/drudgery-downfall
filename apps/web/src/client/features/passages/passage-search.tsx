"use client";

import {
  type JSX,
  type KeyboardEvent,
  type SubmitEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
} from "react";
import { CadenceMenu } from "@/client/features/passages/cadence-menu.tsx";
import type { useDateDialogs } from "@/client/features/passages/date-dialog-state.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import type { useEntry } from "@/client/shared/use-entry.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import { splitPast } from "@/shared/domain/passages/dates.ts";
import { sameText } from "@/shared/domain/passages/passage.ts";
import type { Cadence, LocalDate } from "@/shared/domain/streaks/streaks.ts";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import {
  PassageEmpty,
  PassageSection,
} from "@/shared/presentation/passages/passage-heading.tsx";
import {
  AddBox,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/shared/presentation/ui/add-box.tsx";
import { buttonAppearance } from "@/shared/presentation/ui/button-appearance.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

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
  addInDialog,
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
  // Opens the passage's Add dialog with the search, for passages whose
  // spells need more than text, or undefined to add the text at once.
  readonly addInDialog:
    | ((text: string, opener: HTMLElement | null) => void)
    | undefined;
  readonly cadence: Cadence | undefined;
  readonly setCadence: (value: Cadence | undefined) => void;
  readonly busy: boolean;
}): JSX.Element {
  const hintId = useId();
  const submitEntry = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      if (addInDialog === undefined) {
        reportAsyncEventFailure(submit(event));
      } else {
        event.preventDefault();
        addInDialog(search, inputRef.current);
      }
    },
    [addInDialog, inputRef, search, submit],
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
  if (type === "date") {
    ({ hint } = DATES_COPY);
    if (search !== "") {
      hint = DATES_COPY.matches(found.length, search);
    }
  } else if (type === "schedule") {
    ({ hint } = ACTIVITIES_COPY);
    if (search !== "") {
      hint = ACTIVITIES_COPY.matches(found.length, search);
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
        ?.querySelector('[data-date-mark][data-fresh="true"]')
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
              className="group/past mb-1 border-line/60 border-b border-dashed pb-1"
              open={pastOpen}
              onToggle={togglePast}
            >
              <summary
                {...buttonAppearance({
                  variant: "item",
                  className: "list-none [&::-webkit-details-marker]:hidden",
                })}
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
      {!isDate && group(open, name, type !== "schedule")}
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

export { PassageSearch, PassageSearchResults };
