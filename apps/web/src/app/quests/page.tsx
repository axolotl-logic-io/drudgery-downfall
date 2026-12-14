import type { Metadata } from "next";
import type { JSX } from "react";
import { LibraryView } from "@/server/views/quests/library-view.tsx";
import { LIBRARY_COPY } from "@/ui/copy/library.ts";

const metadata: Metadata = { title: LIBRARY_COPY.title };

function QuestsPage(props: PageProps<"/quests">): Promise<JSX.Element> {
  return LibraryView(props);
}

export { metadata, QuestsPage as default };
