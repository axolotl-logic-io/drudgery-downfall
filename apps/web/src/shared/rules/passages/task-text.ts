// Whether a task already has this text, ignoring case.
function sameText({ text }: { readonly text: string }, entry: string): boolean {
  return text.toLocaleLowerCase() === entry.toLocaleLowerCase();
}

export { sameText };
