import type { ChangeEvent, ChangeEventHandler } from "react";

// Stable callbacks for stories, so JSX props don't take inline functions.

// Lets a dialog return focus to where it was, as a `restoreFocus` prop.
function keepFocus(): boolean {
  return true;
}

// Accepts a move, as an `onMove` or `transfer` prop.
function acceptMove(): Promise<boolean> {
  return Promise.resolve(true);
}

// A checkbox's onChange that hands its new checked state to change.
function checkedBy(
  change: (next: boolean) => void,
): ChangeEventHandler<HTMLInputElement> {
  return (event: ChangeEvent<HTMLInputElement>): void => {
    change(event.target.checked);
  };
}

// A control's onChange that flips checked and hands the result to change.
function toggleBy(
  checked: boolean,
  change: (next: boolean) => void,
): () => void {
  return (): void => {
    change(!checked);
  };
}

// A button's onClick that hands next to change.
function setBy<T>(next: T, change: (next: T) => void): () => void {
  return (): void => {
    change(next);
  };
}

export { acceptMove, checkedBy, keepFocus, setBy, toggleBy };
