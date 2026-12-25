function hasSameText(
  { text }: { readonly text: string },
  entry: string,
): boolean {
  return text.toLocaleLowerCase() === entry.toLocaleLowerCase();
}

export { hasSameText };
