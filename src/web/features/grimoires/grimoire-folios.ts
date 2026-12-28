import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireFolio } from "@/shared/features/grimoires/grimoires-view.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";

function shownFolios(
  folio: GrimoireFolio | undefined,
  selected: readonly PassageId[] | null,
): PassageSummary[] {
  if (folio === undefined) {
    return [];
  }
  const byId = new Map(
    folio.passages.map((entry) => [entry.passage.id, entry]),
  );
  return (selected ?? folio.defaultPassages).flatMap((id) => {
    const entry = byId.get(id);
    if (entry === undefined) {
      return [];
    }
    return [entry];
  });
}

export { shownFolios };
