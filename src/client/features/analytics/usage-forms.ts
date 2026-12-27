import {
  type UsagePlace,
  usagePlace,
} from "@/client/features/analytics/usage-place.ts";
import { recordUsage } from "@/client/features/analytics/usage-recorder.ts";
import type { BrowserActionName } from "@/domain/features/analytics/usage-event.ts";

const TEXT_TYPES: ReadonlySet<string> = new Set([
  "email",
  "number",
  "tel",
  "text",
  "url",
]);

type TextField = HTMLInputElement | HTMLTextAreaElement;

// Choosing from a list and searching aren't writing.
function isTextField(target: EventTarget | null): target is TextField {
  return (
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement &&
      TEXT_TYPES.has(target.type) &&
      target.getAttribute("role") !== "combobox")
  );
}

// Forms that hold typed text which nobody has submitted, and where each one is.
// The text itself stays in the form.
const unsaved = new Map<HTMLFormElement, UsagePlace>();

function abandonedAction({ dataset }: HTMLFormElement): BrowserActionName {
  const { form } = dataset;
  return form === "quick-add" ? "quick-add.abandon" : "form.abandon";
}

function countWhere(isGone: (form: HTMLFormElement) => boolean): void {
  for (const [form, place] of unsaved) {
    if (!isGone(form)) {
      continue;
    }
    unsaved.delete(form);
    recordUsage({ kind: "action", action: abandonedAction(form), ...place });
  }
}

function countRemovedForms(): void {
  countWhere((form) => !form.isConnected);
}

// Next can keep a page that someone left, and only hide it.
function countHiddenForms(): void {
  countWhere((form) => !form.checkVisibility());
}

function countEveryForm(): void {
  countWhere(() => true);
}

let removals: MutationObserver | undefined;

// Most pages have no unsaved text, so this watches only while one does.
function watchRemovals(): void {
  if (unsaved.size === 0) {
    removals?.disconnect();
    removals = undefined;
  } else if (removals === undefined) {
    removals = new MutationObserver(() => {
      countRemovedForms();
      watchRemovals();
    });
    removals.observe(document.body, { childList: true, subtree: true });
  }
}

function noteTyping({ target }: Event): void {
  if (!isTextField(target) || target.form === null) {
    return;
  }
  if (target.value === "") {
    unsaved.delete(target.form);
  } else {
    unsaved.set(target.form, usagePlace(location.pathname));
  }
  watchRemovals();
}

// The server records what happened to a form that someone submitted. A form with
// more steps only moves to the next one, so its text is still unsaved.
function noteSubmit({ target }: Event): void {
  if (
    target instanceof HTMLFormElement &&
    !target.hasAttribute("data-more-steps")
  ) {
    unsaved.delete(target);
    watchRemovals();
  }
}

function watchForms(): () => void {
  const watching = new AbortController();
  const options = { capture: true, signal: watching.signal };
  document.addEventListener("input", noteTyping, options);
  document.addEventListener("submit", noteSubmit, options);
  globalThis.addEventListener("pagehide", countEveryForm, options);
  return () => {
    watching.abort();
    unsaved.clear();
    watchRemovals();
  };
}

export { countHiddenForms, watchForms };
