import { PageNotFound } from "@/server/views/site/page-not-found.tsx";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";
import preview from "../../../../.storybook/preview.tsx";

const MISSING_GRIMOIRE_MESSAGE =
  "That grimoire can't be found. It may have been deleted, or the link may be wrong.";
const LONG_MESSAGE =
  "That page can't be found, and the address you followed may point to a page that was moved, renamed, or removed. Check the address, or go back to the Library to find what you were looking for.";

// What a page that isn't found shows: its message and a link to the Library.
const meta = preview.meta({
  title: "Views/Site/Page Not Found",
  component: PageNotFound,
  tags: ["autodocs"],
  args: { message: PROBLEMS_COPY.pageNotFound },
});

export const Default = meta.story({});

export const MissingGrimoire = meta.story({
  args: { message: MISSING_GRIMOIRE_MESSAGE },
});

export const LongMessage = meta.story({ args: { message: LONG_MESSAGE } });
