"use client";

import {
  type ChangeEvent,
  type JSX,
  type SyntheticEvent,
  useEffect,
  useId,
} from "react";
import { LABEL_FOCUS } from "@/components/base/focus-classes.ts";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { ORNAMENT_MASK } from "@/components/base/ornament-classes.ts";
import { PanelLabel } from "@/components/base/panel-section.tsx";
import { chooseTheme } from "@/components/features/appearance/choose-theme.ts";
import { THEME_SWATCHES } from "@/components/features/appearance/theme-choice.ts";
import { THEME_COPY } from "@/copy/features/appearance/theme.ts";
import { useThemeChoice } from "@/hooks/features/appearance/use-theme-choice.ts";
import { useSettling } from "@/hooks/shared/use-hydrated.ts";

function chooseThemeOf(event: ChangeEvent<HTMLInputElement>): void {
  chooseTheme(event.currentTarget.value);
}

// The tooltip stays available while the choice has focus, including after a
// touch. Escape dismisses just the tooltip before the site panel handles Escape.
function revealThemeName(event: SyntheticEvent<HTMLElement>): void {
  event.currentTarget
    .closest("label")
    ?.removeAttribute("data-tooltip-dismissed");
}

function focusThemeChoice(event: SyntheticEvent<HTMLInputElement>): void {
  event.currentTarget.focus();
  revealThemeName(event);
}

function listenForTooltipEscape(): () => void {
  function dismissThemeNames(event: KeyboardEvent): void {
    if (event.key !== "Escape") {
      return;
    }
    const choices = document.querySelectorAll(
      "[data-theme-choice]:not([data-tooltip-dismissed]):is(:hover, :focus-within)",
    );
    if (choices.length > 0) {
      for (const choice of choices) {
        choice.setAttribute("data-tooltip-dismissed", "");
      }
      event.preventDefault();
      event.stopPropagation();
    }
  }

  document.addEventListener("keydown", dismissThemeNames, true);
  return (): void => {
    document.removeEventListener("keydown", dismissThemeNames, true);
  };
}

// Three fixed texture swatches, applied at once and remembered in this browser.
function AppearanceChoices({
  settings = false,
}: {
  readonly settings?: boolean;
} = {}): JSX.Element {
  useEffect(listenForTooltipEscape, []);
  const chosen = useThemeChoice();
  // The saved theme is chosen once hydrated.
  const settling = useSettling();
  const groupId = useId();

  return (
    <fieldset className="flex flex-col" data-settling={settling}>
      <PanelLabel as="legend">{THEME_COPY.label}</PanelLabel>
      <div
        className={mergeClasses(
          "grid max-w-md grid-cols-3 gap-3 pt-10",
          !settings && "mx-2",
        )}
      >
        {THEME_SWATCHES.map(({ theme, attributes }) => (
          <label
            className={mergeClasses(
              "group/appearance relative block min-h-target min-w-0 cursor-pointer rounded-control border-1 border-transparent p-1 hover:border-muted has-checked:border-primary forced-colors:has-checked:border-system-highlight forced-colors:has-checked:bg-system-highlight",
              LABEL_FOCUS,
            )}
            data-theme-choice=""
            key={theme}
            onPointerEnter={revealThemeName}
          >
            <input
              aria-label={THEME_COPY.themes[theme]}
              checked={theme === chosen}
              className="absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-control focus-visible:shadow-none focus-visible:outline-none"
              name={groupId}
              onChange={chooseThemeOf}
              onClick={focusThemeChoice}
              onFocus={revealThemeName}
              type="radio"
              value={theme}
            />
            <span
              aria-hidden="true"
              className={mergeClasses(
                "theme-swatch relative block h-16 w-full transform-gpu rounded-control bg-(image:--page-decoration) bg-background bg-cover image-quality before:inset-swatch-ornament before:hidden before:mask-(--orn-swatch) after:inset-swatch-ornament after:hidden after:mask-(--orn-swatch-accent) supports-[mask:none]:before:block supports-[mask:none]:after:block",
                ORNAMENT_MASK,
              )}
              {...attributes}
            />
            <span
              className="invisible absolute inset-s-1/2 bottom-full z-(--z-popover) -translate-x-1/2 pb-2 group-first/appearance:inset-s-0 group-first/appearance:translate-x-0 group-last/appearance:inset-s-auto group-last/appearance:inset-e-0 group-last/appearance:translate-x-0 group-not-data-tooltip-dismissed/appearance:group-focus-within/appearance:visible group-not-data-tooltip-dismissed/appearance:group-hover/appearance:visible"
              role="tooltip"
            >
              <span className="block rounded-control border border-line bg-surface px-2 py-1 text-xs whitespace-nowrap text-foreground">
                {THEME_COPY.themes[theme]}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export { AppearanceChoices };
