"use client";

import {
  type ClipboardEvent,
  type DragEvent,
  type JSX,
  type RefObject,
  type SyntheticEvent,
  useCallback,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { Citation } from "@/domain/features/essays/citation.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import { citationParts } from "@/util/features/essays/paragraph.ts";
import { wordCount } from "@/util/features/essays/prose.ts";

import {
  paragraphCaret,
  plainProse,
  readProse,
  setCaret,
} from "./paragraph-dom.ts";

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
  "inline-block min-h-citation max-w-full cursor-pointer wrap-anywhere rounded-control bg-primary/15 px-1.5 align-baseline font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-1 data-[missing=true]:bg-field/70 data-[missing=true]:text-muted data-[selected=true]:outline-2 data-[selected=true]:outline-primary data-[selected=true]:outline-offset-1";

function insertPlainText(
  range: Range,
  selection: Selection,
  text: string,
): void {
  range.deleteContents();
  range.insertNode(document.createTextNode(text));
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function dropRange(field: HTMLDivElement, x: number, y: number): Range {
  const documentWithCaret: Partial<Pick<Document, "caretPositionFromPoint">> =
    document;
  const point = documentWithCaret.caretPositionFromPoint?.(x, y);
  const range = document.createRange();
  if (
    point === undefined ||
    point === null ||
    !field.contains(point.offsetNode)
  ) {
    range.selectNodeContents(field);
    range.collapse(false);
    return range;
  }
  const { offsetNode: node, offset } = point;
  let element: Element | null = node.parentElement;
  if (node instanceof Element) {
    element = node;
  }
  const chip = element?.closest("[data-marker]");
  if (chip !== undefined && chip !== null && field.contains(chip)) {
    range.setStartAfter(chip);
  } else {
    range.setStart(node, offset);
  }
  range.collapse(true);
  return range;
}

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
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (field === null || composingRef.current) {
      return;
    }
    if (readProse(field) !== draft) {
      const wasFocused = document.activeElement === field;
      const offset = paragraphCaret(field);
      const content = document.createDocumentFragment();
      for (const { text, marker } of citationParts(draft, citations)) {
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

  const input = useCallback(
    (event: SyntheticEvent<HTMLDivElement>): void => {
      if (composingRef.current === false) {
        onText(readProse(event.currentTarget));
      }
    },
    [onText],
  );
  const startComposition = useCallback((): void => {
    composingRef.current = true;
  }, []);
  const endComposition = useCallback(
    (event: SyntheticEvent<HTMLDivElement>): void => {
      composingRef.current = false;
      input(event);
    },
    [input],
  );
  const paste = useCallback(
    (event: ClipboardEvent<HTMLDivElement>): void => {
      event.preventDefault();
      const selection = globalThis.getSelection();
      if (busy || selection === null || selection.rangeCount === 0) {
        return;
      }
      // Paste plain text at the selection. Strip marker delimiters from
      // external text.
      const { currentTarget } = event;
      const range = selection.getRangeAt(0);
      if (!currentTarget.contains(range.commonAncestorContainer)) {
        return;
      }
      insertPlainText(
        range,
        selection,
        plainProse(event.clipboardData.getData("text/plain")),
      );
      onText(readProse(currentTarget));
    },
    [busy, onText],
  );
  const drop = useCallback(
    (event: DragEvent<HTMLDivElement>): void => {
      event.preventDefault();
      const text = plainProse(event.dataTransfer.getData("text/plain"));
      const selection = document.getSelection();
      if (busy || text === "" || selection === null) {
        return;
      }
      const { currentTarget: field, clientX, clientY } = event;
      const range = dropRange(field, clientX, clientY);
      field.focus();
      insertPlainText(range, selection, text);
      onText(readProse(field));
    },
    [busy, onText],
  );
  const rememberCaret = useCallback(
    (event: SyntheticEvent<HTMLDivElement>): void => {
      onCaret(paragraphCaret(event.currentTarget));
    },
    [onCaret],
  );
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
      className="max-h-96 min-h-48 w-full min-w-0 resize-y overflow-y-auto rounded-control border border-primary bg-field p-3 font-heading text-base leading-relaxed wrap-anywhere whitespace-pre-wrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary supports-[field-sizing:content]:field-sizing-content supports-[field-sizing:content]:min-h-40"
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
      onPaste={paste}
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
