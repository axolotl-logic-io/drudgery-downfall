const OBJECT_REPLACEMENT = /\uFFFC/gu;

function plainProse(text: string): string {
  return text.replace(OBJECT_REPLACEMENT, "");
}

interface Point {
  readonly node: Node;
  readonly offset: number;
}

// Native edits may introduce blocks or line breaks. A terminal BR is the
// browser's placeholder to keep the empty line editable.
function readProse(container: ParentNode, end?: Point): string {
  let prose = "";
  let hasEarlierContent = false;
  let isAfterBlock = false;
  for (const [index, child] of Array.from(container.childNodes).entries()) {
    if (container === end?.node && index === end.offset) {
      break;
    }
    const isBlock = child instanceof HTMLElement && child.matches("div, p");
    if (child instanceof Text && child.data !== "") {
      if (isAfterBlock) {
        prose += "\n";
      }
      if (child === end?.node) {
        return prose + plainProse(child.data.slice(0, end.offset));
      }
      prose += plainProse(child.data);
      isAfterBlock = false;
      hasEarlierContent = true;
    } else if (child instanceof HTMLElement) {
      if (hasEarlierContent && (isBlock || isAfterBlock)) {
        prose += "\n";
      }
      const { marker } = child.dataset;
      if (marker !== undefined) {
        prose += marker;
      } else if (child instanceof HTMLBRElement) {
        if (child !== container.lastChild) {
          prose += "\n";
        }
      } else {
        prose += readProse(child, end);
      }
      if (end !== undefined && child.contains(end.node)) {
        return prose;
      }
      isAfterBlock = isBlock;
      hasEarlierContent = true;
    }
  }
  return prose;
}

function paragraphCaret(field: HTMLElement): number {
  const selection = document.getSelection();
  if (selection === null || selection.rangeCount === 0) {
    return readProse(field).length;
  }
  const { endContainer, endOffset } = selection.getRangeAt(0);
  if (!field.contains(endContainer)) {
    return readProse(field).length;
  }
  return readProse(field, { node: endContainer, offset: endOffset }).length;
}

// Programmatic changes render a flat sequence of text nodes and chips.
function setCaret(field: HTMLElement, offset: number): void {
  const selection = document.getSelection();
  if (selection === null) {
    return;
  }
  let remaining = offset;
  for (const child of field.childNodes) {
    if (child instanceof Text) {
      if (remaining <= child.data.length) {
        selection.collapse(child, Math.max(0, remaining));
        return;
      }
      remaining -= child.data.length;
    } else if (child instanceof HTMLElement) {
      const { marker } = child.dataset;
      remaining -= marker?.length ?? 0;
    }
  }
  selection.collapse(field, field.childNodes.length);
}

function focusParagraph(field: HTMLElement, offset: number): void {
  field.focus();
  setCaret(field, offset);
}

// The selection's place, when all of it is in the field.
function selectedRange(field: HTMLElement): Range | undefined {
  const selection = document.getSelection();
  if (selection === null || selection.rangeCount === 0) {
    return undefined;
  }
  const range = selection.getRangeAt(0);
  return field.contains(range.commonAncestorContainer)
    ? range.cloneRange()
    : undefined;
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
  const element: Element | null =
    node instanceof Element ? node : node.parentElement;
  const chip = element?.closest("[data-marker]");
  if (chip !== undefined && chip !== null && field.contains(chip)) {
    range.setStartAfter(chip);
  } else {
    range.setStart(node, offset);
  }
  range.collapse(true);
  return range;
}

// Edits go through the browser's commands, so that Undo takes them back. Each
// one sends an input event.
function selectRange(range: Range): void {
  const selection = document.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

function deleteRange(range: Range): void {
  selectRange(range);
  document.execCommand("delete");
}

function insertContent(range: Range, content: DocumentFragment): void {
  const holder = document.createElement("div");
  holder.append(content);
  selectRange(range);
  document.execCommand("insertHTML", false, holder.innerHTML);
}

export {
  deleteRange,
  dropRange,
  focusParagraph,
  insertContent,
  paragraphCaret,
  plainProse,
  readProse,
  selectedRange,
  setCaret,
};
