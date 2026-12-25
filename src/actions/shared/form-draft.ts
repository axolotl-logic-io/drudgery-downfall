function draftOf(form: FormData): Record<string, string> {
  const draft: Record<string, string> = {};
  for (const [key, value] of form) {
    if (typeof value === "string") {
      draft[key] = value;
    }
  }
  return draft;
}

export { draftOf };
