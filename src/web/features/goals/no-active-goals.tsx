import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/web/base/button.tsx";
import { NewGoalDialog } from "@/web/features/goals/new-goal-dialog.tsx";

// The button is part of a sentence, so it takes the sentence's size and lines.
const IN_SENTENCE =
  "inline min-h-0 border-0 p-0 text-start font-[inherit] text-[length:inherit] leading-[inherit]";

/** Tells someone without an active goal where to begin, and lets them add a goal. */
function NoActiveGoals(): JSX.Element {
  const t = useTranslations();
  return (
    <>
      {t.rich("home.noGoals", {
        add: (chunks) => (
          <NewGoalDialog
            active={0}
            trigger={
              <Button variant="link" className={IN_SENTENCE}>
                {chunks}
              </Button>
            }
          />
        ),
      })}
    </>
  );
}

export { NoActiveGoals };
