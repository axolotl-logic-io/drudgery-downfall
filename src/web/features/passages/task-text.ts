function hasSameText({ text }: { readonly text: string }, entry: string): boolean {
  return text.toLocaleLowerCase() === entry.toLocaleLowerCase();
}

function hasSameLabel(
  { label }: { readonly label: { readonly name: string } | null },
  name: string | null,
): boolean {
  if (label === null || name === null) {
    return label === name;
  }
  return hasSameText({ text: label.name }, name);
}

export { hasSameLabel, hasSameText };
