function citationMarker(id: string): string {
  return `\uFFFC${id}\uFFFC`;
}

const CITATION_MARKER =
  /\uFFFC[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\uFFFC/giu;

export { CITATION_MARKER, citationMarker };
