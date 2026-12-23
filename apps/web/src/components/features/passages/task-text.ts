// Whether a task already has this text, ignoring case.
function hasSameText(
  { text }: { readonly text: string },
  entry: string,
): boolean {
  return text.toLocaleLowerCase() === entry.toLocaleLowerCase();
}

export { hasSameText };
