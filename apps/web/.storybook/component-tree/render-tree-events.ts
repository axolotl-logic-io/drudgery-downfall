// The names the render tree probe (in the story's frame) and the render tree
// panel (in Storybook's manager) share over Storybook's channel.

const ADDON_ID = "drudgery-downfall/component-tree";
const PANEL_ID = `${ADDON_ID}/panel`;
// The probe sends the story's RenderTreeReport.
const RENDER_TREE_EVENT = `${ADDON_ID}/render-tree`;
// The panel asks the probe to send the report again.
const RENDER_TREE_REQUEST = `${ADDON_ID}/render-tree-request`;

export { ADDON_ID, PANEL_ID, RENDER_TREE_EVENT, RENDER_TREE_REQUEST };
