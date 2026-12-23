import type { JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { TextLink } from "@/components/base/typography.tsx";
import type { FightBlocker } from "@/components/features/fights/fight-view.ts";

// What stops a fight starting and where the user can clear it.
function FightBlockers({
  blockers,
  className,
}: {
  readonly blockers: readonly FightBlocker[];
  readonly className?: string;
}): JSX.Element {
  return (
    <ul
      className={mergeClasses(
        "flex flex-col gap-1 text-sm wrap-anywhere",
        className,
      )}
    >
      {blockers.map(({ text, action }) => (
        <li key={text}>
          {text}
          {action !== undefined && (
            <>
              {" "}
              <TextLink
                className="pointer-coarse:inline-flex pointer-coarse:min-h-target pointer-coarse:max-w-full pointer-coarse:min-w-target pointer-coarse:items-center pointer-coarse:wrap-anywhere"
                href={action.href}
              >
                {action.label}
              </TextLink>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export { FightBlockers };
