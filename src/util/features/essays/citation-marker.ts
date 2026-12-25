function citationMarker(id: string): string {
  return `\uFFFC${id}\uFFFC`;
}

const CITATION_MARKER =
  /\uFFFC[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\uFFFC/giu;

function markerId(marker: string): string {
  return marker.slice(1, -1).toLowerCase();
}

// The ids of the citations that content holds.
function citationIds(content: string): string[] {
  return Array.from(content.matchAll(CITATION_MARKER), ([marker]) =>
    markerId(marker),
  );
}

export { CITATION_MARKER, citationIds, citationMarker, markerId };
