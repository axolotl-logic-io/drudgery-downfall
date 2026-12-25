"use client";

import {
  type ClipboardEvent,
  type DragEvent,
  type JSX,
  type RefObject,
  type SyntheticEvent,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import {
  deleteRange,
  dropRange,
  focusParagraph,
  insertContent,
  paragraphCaret,
  plainProse,
  readProse,
  selectedRange,
  setCaret,
} from "@/components/features/essays/paragraph-dom.ts";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { Citation } from "@/domain/features/essays/citation.ts";
import {
  CITATION_MARKER,
  citationMarker,
} from "@/util/features/essays/citation-marker.ts";
import {
  citationParts,
  paragraphText,
} from "@/util/features/essays/paragraph.ts";
import { wordCount } from "@/util/features/essays/prose.ts";

function paintChips(
  field: HTMLElement,
  {
    busy,
    selectedMarker,
  }: { readonly busy: boolean; readonly selectedMarker: string | undefined },
  citations: ReadonlyMap<string, Citation>,
): void {
  for (const chip of field.querySelectorAll<HTMLButtonElement>(
    "[data-marker]",
  )) {
    const { marker } = chip.dataset;
    const citation = citations.get(marker ?? "");
    const text = citation?.text ?? "…";
    const isMissing = citation === undefined || citation.referenceId === null;
    let label = COPY.citationName(text);
    let shown = `[${text}]`;
    if (isMissing) {
      label = COPY.missingCitationName(label);
      shown = `${shown} · ${COPY.noLongerInZotero}`;
    }
    chip.setAttribute("aria-label", label);
    chip.setAttribute("data-missing", String(isMissing));
    chip.setAttribute("data-selected", String(marker === selectedMarker));
    chip.disabled = citation === undefined || busy;
    if (chip.textContent !== shown) {
      chip.textContent = shown;
    }
  }
}

const CITATION_CHIP =
  "inline-block min-h-citation max-w-full cursor-pointer wrap-anywhere rounded-control bg-primary/15 px-1.5 align-baseline font-semibold text-foreground data-[missing=true]:bg-field/70 data-[missing=true]:text-muted data-[selected=true]:outline-2 data-[selected=true]:outline-primary data-[selected=true]:outline-offset-1";

// Prose as text and chips. paintChips gives the chips their labels.
function proseContent(
  prose: string,
  citations: readonly Citation[],
): DocumentFragment {
  const content = document.createDocumentFragment();
  for (const { text, marker } of citationParts(prose, citations)) {
    if (marker === undefined) {
      content.append(text);
    } else {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.contentEditable = "false";
      chip.className = CITATION_CHIP;
      chip.setAttribute("data-marker", marker);
      content.append(chip);
    }
  }
  return content;
}

// The clipboard type that keeps the citation markers of cut prose.
const PROSE_TYPE = "application/x-paragraph-prose";

function ParagraphField({
  draft,
  citations,
  selectedMarker,
  busy,
  fieldRef,
  onCaret,
  onText,
  onCitation,
}: {
  readonly draft: string;
  readonly citations: readonly Citation[];
  readonly selectedMarker: string | undefined;
  readonly busy: boolean;
  readonly fieldRef: RefObject<HTMLDivElement | null>;
  readonly onCaret: (offset: number) => void;
  readonly onText: (text: string) => void;
  readonly onCitation: (marker: string, chip: HTMLButtonElement) => void;
}): JSX.Element {
  const countId = useId();
  const composingRef = useRef<boolean>(false);
  // Where the caret was when focus last left the text.
  const caretRef = useRef<number | undefined>(undefined);
  // The text being dragged, while the drag started in this field.
  const draggedRef = useRef<Range | undefined>(undefined);
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (field === null || composingRef.current) {
      return;
    }
    if (readProse(field) !== draft) {
      const wasFocused = document.activeElement === field;
      const offset = paragraphCaret(field);
      const content = proseContent(draft, citations);
      if (draft.endsWith("\n")) {
        content.append(document.createElement("br"));
      }
      field.replaceChildren(content);
      if (wasFocused) {
        setCaret(field, offset);
      }
    }
    paintChips(
      field,
      { busy, selectedMarker },
      new Map(
        citations.map((citation) => [citationMarker(citation.id), citation]),
      ),
    );
  }, [busy, citations, draft, fieldRef, selectedMarker]);
  // Someone who opens a paragraph from the site is about to edit it. A page
  // that loads at a paragraph's address is busy until it hydrates, and leaves
  // focus alone. Back shows the page again as it was, and runs this again, so
  // the caret returns to its place.
  const focusOpened = useEffectEvent((): void => {
    if (!busy && fieldRef.current !== null) {
      focusParagraph(fieldRef.current, caretRef.current ?? draft.length);
    }
  });
  useEffect(() => {
    focusOpened();
  }, []);

  function input(event: SyntheticEvent<HTMLDivElement>): void {
    if (composingRef.current === false) {
      onText(readProse(event.currentTarget));
    }
  }
  function startComposition(): void {
    composingRef.current = true;
  }
  function endComposition(event: SyntheticEvent<HTMLDivElement>): void {
    composingRef.current = false;
    input(event);
  }
  // Cut keeps a citation, so that Paste can put it back.
  function cut(event: ClipboardEvent<HTMLDivElement>): void {
    const range = selectedRange(event.currentTarget);
    if (busy || range === undefined) {
      return;
    }
    const text = readProse(range.cloneContents());
    if (text.search(CITATION_MARKER) >= 0) {
      event.preventDefault();
      event.clipboardData.setData(
        "text/plain",
        paragraphText({ text, citations }),
      );
      event.clipboardData.setData(PROSE_TYPE, text);
      deleteRange(range);
    }
  }
  // The prose of an earlier cut, unless one of its citations is unknown here or
  // is back in the text.
  function cutProse(data: DataTransfer): string | undefined {
    const prose = data.getData(PROSE_TYPE);
    const known = new Set(citations.map(({ id }) => citationMarker(id)));
    const markers = prose.match(CITATION_MARKER) ?? [];
    return prose !== "" &&
      markers.every((marker) => known.has(marker) && !draft.includes(marker))
      ? prose
      : undefined;
  }
  function paste(event: ClipboardEvent<HTMLDivElement>): void {
    event.preventDefault();
    const range = selectedRange(event.currentTarget);
    if (busy || range === undefined) {
      return;
    }
    // Paste plain text at the selection, or an earlier cut with its citations.
    // Strip marker delimiters from external text.
    const prose =
      cutProse(event.clipboardData) ??
      plainProse(event.clipboardData.getData("text/plain"));
    insertContent(range, proseContent(prose, citations));
  }
  function startDrag(event: DragEvent<HTMLDivElement>): void {
    draggedRef.current = selectedRange(event.currentTarget);
  }
  function endDrag(): void {
    draggedRef.current = undefined;
  }
  function drop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    let prose = plainProse(event.dataTransfer.getData("text/plain"));
    if (busy || prose === "") {
      return;
    }
    const { currentTarget: field, clientX, clientY } = event;
    const range = dropRange(field, clientX, clientY);
    const { current: dragged } = draggedRef;
    field.focus();
    if (dragged !== undefined && event.dataTransfer.dropEffect !== "copy") {
      if (dragged.isPointInRange(range.startContainer, range.startOffset)) {
        return;
      }
      prose = readProse(dragged.cloneContents());
      deleteRange(dragged);
    }
    insertContent(range, proseContent(prose, citations));
  }
  function rememberCaret(event: SyntheticEvent<HTMLDivElement>): void {
    const offset = paragraphCaret(event.currentTarget);
    caretRef.current = offset;
    onCaret(offset);
  }
  const activateCitation = useEffectEvent((event: MouseEvent): void => {
    if (event.target instanceof Element) {
      const chip = event.target.closest("button");
      const { marker } = chip?.dataset ?? {};
      if (chip instanceof HTMLButtonElement && marker !== undefined && !busy) {
        onCitation(marker, chip);
      }
    }
  });
  useLayoutEffect((): (() => void) | undefined => {
    const field = fieldRef.current;
    if (field === null) {
      return undefined;
    }
    function activate(event: MouseEvent): void {
      activateCitation(event);
    }
    field.addEventListener("click", activate);
    return (): void => {
      field.removeEventListener("click", activate);
    };
  }, [fieldRef]);

  const field = (
    // biome-ignore lint/a11y/useSemanticElements: The multiline editing host contains interactive inline citations.
    <div
      ref={fieldRef}
      className="max-h-96 min-h-48 w-full min-w-0 resize-y overflow-y-auto rounded-control border border-primary bg-field p-3 font-heading text-base leading-relaxed wrap-anywhere whitespace-pre-wrap supports-[field-sizing:content]:field-sizing-content supports-[field-sizing:content]:min-h-40"
      tabIndex={0}
      role="textbox"
      aria-label={COPY.paragraphText}
      aria-describedby={countId}
      aria-multiline="true"
      aria-readonly={busy}
      contentEditable={!busy}
      onInput={input}
      onCompositionStart={startComposition}
      onCompositionEnd={endComposition}
      onCut={cut}
      onPaste={paste}
      onDragStart={startDrag}
      onDragEnd={endDrag}
      onDrop={drop}
      onBlur={rememberCaret}
    />
  );
  return (
    <div className="grid min-w-0 content-start gap-1">
      {field}
      <p id={countId} className="text-end text-sm text-muted tabular-nums">
        {COPY.words(wordCount(draft))}
      </p>
    </div>
  );
}

export { ParagraphField };
