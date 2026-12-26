/** Shared composition guidance; additive metadata, never a component variant. */
export const DESIGN_GUIDANCE = {
  document: "docs/design-quality.md",
  summary: "Keep Kinetic screens neutral and task-focused. Discover and inspect existing components before composing. Label fictional sample data; never imply a connected service, real metrics or live activity in a mockup. Use semantic Lucide icons and documented tokens. Keep intentional variants available, choosing them only for a stated purpose.",
  checks: [
    "Use a literal page title, one label per field and action-specific buttons. Keep help that prevents mistakes; remove repeated slogans, eyebrows and low-value counts.",
    "Start with neutral Card and Button. Use Badge and Status Icon for meaningful state; reserve Gradient Background and glass surfaces for an explicit visual brief, away from dense data.",
    "Use Field with Input, Select or Combobox; match adjacent control sizes and keep labels, errors and actions near their controls.",
    "Use Table for records with sorting or selection, List for items and Description List for record facts. Make a row a link only when it has one destination and no competing interactive controls.",
    "Use Chart Frame with Line, Bar or Donut Chart and the underlying data table. Name units, period and baseline. Keep single-point data visible; do not invent evidence.",
    "Use Window Layers to coordinate Dialog, Alert Dialog and Chat Panel. Keep one primary action per task; do not stack modal decisions.",
    "Match Skeleton geometry to loaded content. Reserve media dimensions and selected-state space. Respect reduced motion and avoid ambient pulsing.",
    "Persist meaningful navigation tabs and filters in the host URL, validate values and support Back/Forward. Do not force local disclosure state into URLs.",
    "Check the actual gallery route and full preview at 320, 390, 768 and 1440 pixels, light/dark, reduced motion and keyboard. Inspect overflow, focus, scrolling and loading transitions."
  ]
};
