// A form's field as text. A missing field, or a file, reads as an empty one.
function textField(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export { textField };
