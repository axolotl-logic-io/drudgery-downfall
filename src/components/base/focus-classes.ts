// The theme's focus outline, on a label or a box around an input that is unseen
// or has no edge of its own. It draws the outline that the input would have.
// The outline of every other control comes from themes.css.
const LABEL_FOCUS =
  "has-[:focus-visible]:[outline:var(--focus-outline)] has-[:focus-visible]:outline-offset-(--focus-offset)";

export { LABEL_FOCUS };
