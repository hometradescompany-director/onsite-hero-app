# Atlas homepage composition refinement — pass 1

## Scope
- Refine only the public homepage’s composition: spacing, vertical rhythm, hierarchy, grouping, and relative emphasis.
- Preserve all content, navigation, routes, authentication behavior, 3D interactions, controls, and destinations.
- Do not add imagery, animation, product concepts, or backend changes.

## Changes
- Clarify the opening view into three visual regions: primary statement, ambient chamber, and secondary inspection controls.
- Reduce competing emphasis among hero controls, module selector, and inspector while keeping every control present and usable.
- Establish one consistent section cadence below the chamber, with tighter headings, denser cards, and clearer section boundaries.
- Improve mobile stacking so controls, inspector, and module selector read in sequence without overlap.
- Use the existing theme tokens and restrained surfaces; reduce glass and glow where they compete with hierarchy.

## Technical scope
- Limit edits to `src/routes/index.tsx` and `src/components/atlas-public/atlas-public.css`, unless validation identifies a composition-only issue in the existing hero markup.
- Keep current component APIs and interaction state unchanged.

## Verification
- Check desktop and mobile rendering for hierarchy, overlap, readable grouping, and unchanged links/interactions.
- Run the focused type check available to the project.
- Stop after this composition pass; no publish or push.
