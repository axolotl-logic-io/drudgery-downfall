"use client";

import {
  type ChangeEvent,
  type ComponentProps,
  type JSX,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { CadenceMenu } from "@/client/features/passages/cadence-menu.tsx";
import { DateCalendar } from "@/client/features/passages/date-calendar.tsx";
import { chosenCalendarDay } from "@/client/features/passages/date-calendar-focus.ts";
import {
  editorFor,
  type PassageChangeAction,
  type PassageChanges,
  usePassageChangeAction,
} from "@/client/features/passages/passage-changes.ts";
import type {
  Refuse,
  SpellDraft,
} from "@/client/features/passages/spell-draft.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { FormDialog } from "@/client/shared/form-dialog.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/client/shared/ui/dialog-actions.tsx";
import {
  SelectControl,
  TextAreaField,
  TextField,
} from "@/client/shared/ui/field.tsx";
import type {
  ComingDate,
  PropheciesPassages,
} from "@/shared/contracts/passages/dates.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import type { StreakTaskPassages } from "@/shared/contracts/streaks/streak-task-passages.ts";
import { sameText } from "@/shared/domain/passages/passage.ts";
import type { SpellChange } from "@/shared/domain/passages/spell.ts";
import type { Cadence, LocalDate } from "@/shared/domain/streaks/streaks.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { EDITABLE_LIST_COPY } from "@/shared/presentation/copy/editable-list.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { DateLeaf } from "@/shared/presentation/dates/date-leaf.tsx";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import type { EditorOptions } from "@/shared/presentation/ui/editable-list-contract.ts";
import { Alert, FormStatus } from "@/shared/presentation/ui/form-message.tsx";

const ADD_COPY: typeof GRIMOIRE_OVERVIEW_COPY.adder =
  GRIMOIRE_OVERVIEW_COPY.adder;
const DATE_COPY: typeof DATES_COPY.dialog = DATES_COPY.dialog;

interface DateStep {
  readonly destination: string;
  readonly today: LocalDate;
  readonly title?: string;
  readonly initialDay?: LocalDate;
  readonly fixedText?: boolean | undefined;
}

interface ComposerDialog {
  readonly modal?: Pick<
    ComponentProps<typeof FormDialog>,
    "title" | "closeLabel" | "trigger" | "onCloseAutoFocus"
  > & { readonly initiallyOpen?: boolean };
  readonly cancelLabel: string;
  readonly submitLabel: string;
  readonly pending?: string;
}

interface ComposerProps {
  readonly field: Pick<
    ComponentProps<typeof TextField>,
    "label" | "hint" | "placeholder" | "maxLength"
  >;
  readonly initial?: string;
  readonly multiline?: boolean;
  readonly validate: EditorOptions["validate"];
  readonly save: (draft: SpellDraft, refuse: Refuse) => Promise<boolean>;
  readonly defaultCadence?: Cadence | undefined;
  readonly offerCadence?: boolean;
  readonly date?: DateStep | undefined;
  readonly blocked?: boolean;
  readonly before?: ReactNode;
  readonly after?: ReactNode;
}

type SpellComposerProps = ComposerProps &
  (
    | { readonly dialog: ComposerDialog; readonly repeat?: undefined }
    | {
        readonly dialog?: undefined;
        readonly repeat: { readonly save: string; readonly saving: string };
      }
  );

function SpellCalendar({
  date,
  chosen,
  textProps,
  canEditText,
  inputRef,
  calendarRef,
  choose,
}: {
  readonly date: DateStep;
  readonly chosen: LocalDate;
  readonly textProps: ComponentProps<typeof TextField> & {
    readonly value: string;
  };
  readonly canEditText: boolean;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly calendarRef: RefObject<HTMLDivElement | null>;
  readonly choose: (day: LocalDate) => void;
}): JSX.Element {
  const words = dayWords(chosen, date.today);
  let dateText = (
    <p className="wrap-anywhere font-semibold">{textProps.value}</p>
  );
  if (canEditText) {
    dateText = (
      <TextField
        {...textProps}
        label={DATE_COPY.text}
        hint={undefined}
        maxLength={editorFor("date").maxLength}
        ref={inputRef}
      />
    );
  }
  return (
    <div className="grid min-w-0 gap-3" ref={calendarRef}>
      {dateText}
      <DateCalendar
        label={DATE_COPY.date}
        chosen={chosen}
        today={date.today}
        onChoose={choose}
      />
      <p className="flex min-w-0 items-center gap-3 text-muted text-sm">
        <DateLeaf words={words} />
        <span className="grid min-w-0">
          <strong className="text-foreground">{words.name}</strong>
          <span>{words.countdown}</span>
        </span>
      </p>
    </div>
  );
}

function RepeatSpellForm({
  busy,
  inCalendar,
  back,
  repeat,
  send,
  body,
  problem,
}: {
  readonly busy: boolean;
  readonly inCalendar: boolean;
  readonly back: () => void;
  readonly repeat: { readonly save: string; readonly saving: string };
  readonly send: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly body: ReactNode;
  readonly problem: string | undefined;
}): JSX.Element {
  let actions = (
    <Button
      busy={busy}
      className="grid grid-cols-quick-add-action before:col-start-1 before:row-start-1"
      disabled={busy}
      key="add"
      type="submit"
    >
      <span
        aria-hidden={busy}
        className="col-span-2 col-start-1 row-start-1 aria-hidden:invisible"
      >
        {repeat.save}
      </span>
      <span
        aria-hidden={!busy}
        className="col-start-2 row-start-1 aria-hidden:invisible"
      >
        {repeat.saving}
      </span>
    </Button>
  );
  if (inCalendar) {
    actions = (
      <>
        <Button key="back" variant="secondary" onClick={back}>
          {DATES_COPY.quickAdd.back}
        </Button>
        <Button busy={busy} disabled={busy} key="add-date" type="submit">
          {DATE_COPY.add}
        </Button>
      </>
    );
  }
  return (
    <>
      <form className="flex flex-col gap-3" noValidate={true} onSubmit={send}>
        {body}
        <div className="flex flex-wrap gap-2">{actions}</div>
      </form>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </>
  );
}

function ComposerDialogForm({
  dialog,
  calendarTitle,
  busy,
  saving,
  open,
  send,
  body,
  problem,
  changeOpen,
  opened,
  reset,
}: {
  readonly dialog: ComposerDialog;
  readonly calendarTitle: string | false | undefined;
  readonly busy: boolean;
  readonly saving: boolean;
  readonly open: boolean;
  readonly send: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly body: ReactNode;
  readonly problem: string | undefined;
  readonly changeOpen: (next: boolean) => void;
  readonly opened: (event: Event) => void;
  readonly reset: (event: Event) => void;
}): JSX.Element {
  let { submitLabel, pending, cancelLabel } = dialog;
  const { modal } = dialog;
  let title = modal?.title;
  let closeLabel = modal?.closeLabel;
  if (typeof calendarTitle === "string") {
    title = calendarTitle;
    ({
      close: closeLabel,
      cancel: cancelLabel,
      add: submitLabel,
      adding: pending,
    } = DATE_COPY);
  }
  const form = (
    <form className="grid min-w-0 gap-3" noValidate={true} onSubmit={send}>
      {body}
      {problem !== undefined && <Alert>{problem}</Alert>}
      {pending !== undefined && (
        <FormStatus icon="more">{saving === true && pending}</FormStatus>
      )}
      <DialogActions>
        <DialogCancel disabled={saving}>{cancelLabel}</DialogCancel>
        <Button busy={busy} disabled={busy} type="submit">
          {submitLabel}
        </Button>
      </DialogActions>
    </form>
  );
  if (modal === undefined) {
    return form;
  }
  return (
    <FormDialog
      title={title ?? modal.title}
      closeLabel={closeLabel ?? modal.closeLabel}
      closeDisabled={saving}
      trigger={modal.trigger}
      open={open}
      onOpenChange={changeOpen}
      onOpenAutoFocus={opened}
      onCloseAutoFocus={reset}
    >
      {form}
    </FormDialog>
  );
}

function SpellTextField({
  multiline,
  inputRef,
  areaRef,
  textProps,
}: {
  readonly multiline: boolean | undefined;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly areaRef: RefObject<HTMLTextAreaElement | null>;
  readonly textProps: ComposerProps["field"] & {
    readonly autoComplete: string;
    readonly name: string;
    readonly value: string;
    readonly onChange: (
      event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => void;
    readonly error: string | undefined;
    readonly readOnly: boolean;
  };
}): JSX.Element {
  if (multiline === true) {
    return <TextAreaField {...textProps} ref={areaRef} rows={4} />;
  }
  return <TextField {...textProps} ref={inputRef} />;
}

// Enter text, choose a day when the destination is a Dates scroll, and save
// through the caller. A dialog closes on save. Quick Add clears the entry
// immediately while keeping its destination controls available.
function SpellComposer({
  field,
  initial = "",
  multiline,
  validate,
  save,
  defaultCadence,
  offerCadence,
  date,
  blocked = false,
  before,
  after,
  dialog,
  repeat,
}: SpellComposerProps): JSX.Element {
  const [open, setOpen] = useState(dialog?.modal?.initiallyOpen ?? false);
  const [text, setText] = useState(initial);
  const [invalid, setInvalid] = useState<string | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [cadence, setCadence] = useState(defaultCadence);
  const [dateDraft, setDateDraft] = useState<string | undefined>(undefined);
  const [day, setDay] = useState<
    | {
        readonly destination: string;
        readonly value: LocalDate;
      }
    | undefined
  >(undefined);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const backFocusRef = useRef<boolean>(false);
  const inCalendar =
    date !== undefined &&
    (dateDraft !== undefined || date.initialDay !== undefined);
  const destination = date?.destination;
  const busy = blocked === true || saving;

  const focusText = useCallback((): void => {
    (inputRef.current ?? areaRef.current)?.focus();
  }, []);
  useEffect(() => {
    if (inCalendar && calendarRef.current !== null) {
      chosenCalendarDay(calendarRef.current)?.focus();
    } else if (backFocusRef.current) {
      backFocusRef.current = false;
      focusText();
    }
  }, [focusText, inCalendar]);

  function write(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ): void {
    setText(event.currentTarget.value);
    setInvalid(undefined);
    setProblem(undefined);
  }
  const back = useCallback((): void => {
    if (dateDraft !== undefined) {
      setText(dateDraft);
    }
    setDateDraft(undefined);
    setProblem(undefined);
    setInvalid(undefined);
    backFocusRef.current = true;
  }, [dateDraft]);
  const changeOpen = useCallback(
    (next: boolean): void => {
      if (savingRef.current) {
        return;
      }
      if (!next && inCalendar) {
        back();
        return;
      }
      setOpen(next);
    },
    [back, inCalendar],
  );
  const closeFocus = dialog?.modal?.onCloseAutoFocus;
  const reset = useCallback(
    (event: Event): void => {
      setText(initial);
      setInvalid(undefined);
      setProblem(undefined);
      setCadence(defaultCadence);
      setDateDraft(undefined);
      setDay(undefined);
      closeFocus?.(event);
    },
    [closeFocus, defaultCadence, initial],
  );
  const opened = useCallback(
    (event: Event): void => {
      event.preventDefault();
      focusText();
      if (initial !== "") {
        (inputRef.current ?? areaRef.current)?.select();
      }
    },
    [focusText, initial],
  );
  const choose = useCallback(
    (value: LocalDate): void => {
      if (destination !== undefined) {
        setDay({ destination, value });
        setProblem(undefined);
      }
    },
    [destination],
  );
  const matchingDay = day?.destination === destination && day?.value;
  let chosen = date?.initialDay ?? date?.today;
  if (typeof matchingDay === "string") {
    chosen = matchingDay;
  }
  const hasDate = date !== undefined;
  const ownsDialog = dialog?.modal !== undefined;
  const repeats = dialog === undefined;
  const send = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      if (busy === true || savingRef.current) {
        return;
      }
      const checked = validate(text);
      if ("problem" in checked) {
        setInvalid(checked.problem);
        focusText();
        return;
      }
      setInvalid(undefined);
      setProblem(undefined);
      if (!inCalendar && hasDate) {
        setDateDraft(text);
        setText(checked.text);
        return;
      }

      savingRef.current = true;
      setSaving(true);
      if (repeats) {
        if (inCalendar) {
          backFocusRef.current = true;
          setDateDraft(undefined);
        } else {
          focusText();
        }
        setText("");
      }
      function finish(saved: boolean): void {
        if (saved) {
          if (repeats) {
            setDay(undefined);
          }
          if (ownsDialog) {
            setOpen(false);
          }
        } else if (repeats) {
          setText((newer) => newer || text);
        } else if (!inCalendar) {
          focusText();
        }
      }
      function settle(): void {
        savingRef.current = false;
        setSaving(false);
      }
      const draft = { text: checked.text, day: chosen, cadence };
      reportAsyncEventFailure(
        Promise.resolve()
          .then(() => save(draft, setProblem))
          .then(finish)
          .finally(settle),
      );
    },
    [
      busy,
      cadence,
      chosen,
      focusText,
      hasDate,
      inCalendar,
      ownsDialog,
      repeats,
      save,
      text,
      validate,
    ],
  );

  const textProps = {
    ...field,
    autoComplete: "off",
    name: "text",
    value: text,
    onChange: write,
    error: invalid,
    readOnly: dialog !== undefined && busy,
  };
  let body = (
    <>
      {before}
      <SpellTextField
        multiline={multiline}
        inputRef={inputRef}
        areaRef={areaRef}
        textProps={textProps}
      />
      {after}
      {offerCadence === true && (
        <CadenceMenu
          cadence={cadence}
          onChange={setCadence}
          inputRef={inputRef}
          disabled={busy}
          portal={true}
          startAligned={true}
        />
      )}
    </>
  );
  if (chosen !== undefined && inCalendar) {
    body = (
      <SpellCalendar
        date={date}
        chosen={chosen}
        textProps={textProps}
        canEditText={dialog !== undefined && date.fixedText !== true}
        inputRef={inputRef}
        calendarRef={calendarRef}
        choose={choose}
      />
    );
  }
  if (dialog === undefined) {
    return (
      <RepeatSpellForm
        busy={busy}
        inCalendar={inCalendar}
        back={back}
        repeat={repeat}
        send={send}
        body={body}
        problem={problem}
      />
    );
  }

  return (
    <ComposerDialogForm
      dialog={dialog}
      calendarTitle={inCalendar && date.title}
      busy={busy}
      saving={saving}
      open={open}
      send={send}
      body={body}
      problem={problem}
      changeOpen={changeOpen}
      opened={opened}
      reset={reset}
    />
  );
}

type HomeSpellDestination =
  | {
      readonly passages: PropheciesPassages;
      readonly dates: readonly ComingDate[];
    }
  | {
      readonly passages: StreakTaskPassages;
      readonly cadence: Cadence;
    };

function HomeSpellAdd({
  destination,
  action: { run, busy },
}: {
  readonly destination: HomeSpellDestination;
  readonly action: PassageChangeAction;
}): JSX.Element | null {
  const [picked, setPicked] = useState<string | undefined>();
  const { choices } = destination.passages;
  let defaultPassage: string | undefined;
  let title: string = DATES_COPY.home.addDate;
  let field: ComposerProps["field"] = {
    label: DATES_COPY.home.field,
    hint: DATES_COPY.home.hint,
  };
  let cadence: Cadence | undefined;
  if ("cadence" in destination) {
    ({ cadence } = destination);
    defaultPassage = destination.passages.defaults[cadence];
    title = HOME_COPY.addTask(cadence);
    field = { label: HOME_COPY.taskField };
  } else {
    ({ defaultPassage } = destination.passages);
  }
  const list =
    choices.find(({ id }) => id === (picked ?? defaultPassage)) ?? choices[0];
  const save = useCallback(
    (draft: SpellDraft, refuse: Refuse): Promise<boolean> => {
      if (list === undefined) {
        return Promise.resolve(false);
      }
      const { id, questId, grimoireName, name } = list;
      const { text, day } = draft;
      let savedStatus: string;
      if ("dates" in destination) {
        if (
          day === undefined ||
          !("today" in list) ||
          typeof list.today !== "string"
        ) {
          return Promise.resolve(false);
        }
        const words = dayWords(day, list.today).inStatus;
        const match = destination.dates.find(
          (item) =>
            item.listId === id && item.day === day && sameText(item, text),
        );
        if (match !== undefined) {
          refuse(DATE_COPY.already(match.text, words));
          return Promise.resolve(false);
        }
        savedStatus = DATES_COPY.home.added(
          text,
          HOME_COPY.passageName(grimoireName, name),
          words,
        );
      } else {
        savedStatus = HOME_COPY.taskAdded(text, grimoireName, name);
      }
      return run(
        { questId, listId: id, change: { kind: "add", ...draft } },
        { formProblem: refuse, savedStatus },
      );
    },
    [destination, list, run],
  );
  if (list === undefined) {
    return null;
  }
  let date: DateStep | undefined;
  let type: "task" | "date" = "task";
  if ("today" in list && typeof list.today === "string") {
    type = "date";
    date = {
      today: list.today,
      destination: list.id,
      title: DATE_COPY.addTitle(
        HOME_COPY.passageName(list.grimoireName, list.name),
      ),
    };
  }
  return (
    <SpellComposer
      field={field}
      validate={editorFor(type).validate}
      blocked={busy}
      dialog={{
        cancelLabel: HOME_COPY.cancel,
        submitLabel: HOME_COPY.add,
        modal: {
          title,
          closeLabel: HOME_COPY.close,
          onCloseAutoFocus: (): void => {
            setPicked(undefined);
          },
          trigger: (
            <Button className="self-start" variant="link" icon="plus">
              {title}
            </Button>
          ),
        },
      }}
      after={
        <SelectControl
          aria-label={HOME_COPY.passageField}
          disabled={busy}
          onValueChange={setPicked}
          value={list.id}
          options={choices.map(({ id, grimoireName, name }) => ({
            value: id,
            label: HOME_COPY.passageName(grimoireName, name),
          }))}
        />
      }
      defaultCadence={cadence}
      offerCadence={type === "task"}
      date={date}
      save={save}
    />
  );
}

function ComingDateAdd({
  passages,
  dates,
}: {
  readonly passages: PropheciesPassages;
  readonly dates: readonly ComingDate[];
}): JSX.Element {
  const action = usePassageChangeAction();
  return <HomeSpellAdd action={action} destination={{ passages, dates }} />;
}

type SpellDialogChoice =
  | { readonly kind: "add" }
  | {
      readonly kind: "edit";
      readonly item: Spell;
      readonly opener: HTMLElement;
    };

// A refusal stays in the scroll's dialog. A successful mutation
// publishes its feedback and Undo through the scroll's action.
function SpellDialog({
  choice,
  list,
  contents,
  run,
  fallback,
  onClose,
}: {
  readonly choice: SpellDialogChoice;
  readonly list: Passage;
  readonly contents: readonly Spell[];
  readonly run: PassageChanges["runOn"];
  readonly fallback: RefObject<HTMLElement | null>;
  readonly onClose: () => void;
}): JSX.Element {
  const { id, type, name } = list;
  const editor = editorFor(type);
  let title = GRIMOIRE_OVERVIEW_COPY.addTo(type, name);
  let initial = "";
  let submitLabel: string = ADD_COPY.add;
  let pending: string = ADD_COPY.adding;
  let initialCadence: Cadence | undefined;
  if (choice.kind === "edit") {
    ({ label: title, save: submitLabel } = editor);
    initial = choice.item.text;
    pending = EDITABLE_LIST_COPY.saving;
    if (type === "task" && choice.item.recurring) {
      initialCadence = choice.item.cadence;
    }
  }

  const validate = useCallback(
    (text: string): ReturnType<EditorOptions["validate"]> => {
      const checked = editor.validate(text);
      if ("text" in checked && !sameText({ text: initial }, checked.text)) {
        const same = contents.find((item) => sameText(item, checked.text));
        if (same !== undefined) {
          return { problem: ADD_COPY.already(same.text, same.checkedOff) };
        }
      }
      return checked;
    },
    [contents, editor, initial],
  );
  const save = useCallback(
    ({ text, cadence }: SpellDraft, refuse: Refuse): Promise<boolean> => {
      let change: SpellChange;
      if (choice.kind === "edit") {
        const cadenceChanged = type === "task" && cadence !== initialCadence;
        if (text === choice.item.text && !cadenceChanged) {
          return Promise.resolve(true);
        }
        change = {
          kind: "edit",
          id: choice.item.id,
          text,
          ...(cadenceChanged && { cadence: cadence ?? null }),
        };
      } else {
        change = {
          kind: "add",
          text,
          ...(cadence !== undefined && { cadence }),
        };
      }
      return run({ id, type }, change, { formProblem: refuse });
    },
    [choice, id, initialCadence, run, type],
  );
  const closed = useCallback(
    (event: Event): void => {
      event.preventDefault();
      if (choice.kind === "edit" && choice.opener.isConnected) {
        choice.opener.focus();
      }
      if (choice.kind === "add" || document.activeElement !== choice.opener) {
        fallback.current?.focus();
      }
      onClose();
    },
    [fallback, choice, onClose],
  );
  return (
    <SpellComposer
      initial={initial}
      field={{ label: ADD_COPY.text(type), maxLength: editor.maxLength }}
      multiline={editor.multiline === true}
      validate={validate}
      save={save}
      defaultCadence={initialCadence}
      offerCadence={type === "task"}
      dialog={{
        cancelLabel: PASSAGES_COPY.cancel,
        submitLabel,
        pending,
        modal: {
          title,
          closeLabel: PASSAGES_COPY.close,
          trigger: null,
          initiallyOpen: true,
          onCloseAutoFocus: closed,
        },
      }}
    />
  );
}

export { ComingDateAdd, HomeSpellAdd, SpellComposer, SpellDialog };
