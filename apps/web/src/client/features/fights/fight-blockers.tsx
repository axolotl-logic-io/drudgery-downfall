import type { JSX } from "react";
import { TextLink } from "@/shared/presentation/ui/typography.tsx";
import type { FightBlocker } from "@/shared/presentation/fights/fight-view.ts";

// What stops a fight starting and where the user can clear it.
function FightBlockers({
  blockers,
  className = "",
}: {
  readonly blockers: readonly FightBlocker[];
  readonly className?: string;
}): JSX.Element {
  return (
    <ul
      className={`wrap-anywhere mb-2.5 flex flex-col gap-1 text-sm ${className}`}
    >
      {blockers.map(({ text, action }) => (
        <li key={text}>
          {text}
          {action !== undefined && (
            <>
              {" "}
              <TextLink
                className="pointer-coarse:wrap-anywhere pointer-coarse:inline-flex pointer-coarse:min-h-(--target-size) pointer-coarse:min-w-(--target-size) pointer-coarse:max-w-full pointer-coarse:items-center"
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
