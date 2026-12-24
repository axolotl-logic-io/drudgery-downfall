function swatchLabel(control: Element | null): HTMLLabelElement {
  if (control instanceof HTMLInputElement) {
    const [label] = control.labels ?? [];
    if (label !== undefined) {
      return label;
    }
  }
  throw new Error("The swatch has no label");
}

export { swatchLabel };
