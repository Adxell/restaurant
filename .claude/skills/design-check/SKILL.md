---
name: design-check
description: Reviews and polishes the screens of this restaurant app so they look designed for this restaurant and not generated. Finds generic or inconsistent styling, then fixes it one layer at a time within the existing design (David Libre titles, navy and orange, engraved herbs, asymmetric corners). Use when the user asks to unslop, polish, clean up, restyle or review the look of a page, or after building a new page or component in frontend/.
---

# Design check

The restaurant already has a design that the user chose. This skill protects it: find what looks generic or off, fix that, and leave the rest alone. It never invents a new look.

- `references/design.md`: the design, its values and the choices that must stay. Read it first.
- `references/signs.md`: what to look for, with the fix for each.
- `scripts/scan.mjs`: finds the signs that can be found in code.

## Steps

1. **Look.** Find the route and the components that draw the page. If the app is running, take screenshots at 1440 and 390 wide. Judge what people see, not only the classes.
2. **Scan.** From the repo root, run `node .claude/skills/design-check/scripts/scan.mjs [folder or file]`. Each result is a place to look at, not proof of a problem.
3. **List.** Go through `signs.md` and write one line per problem: where it is, what is wrong, the fix.
4. **Size the job.**
   - Nothing real: say so, suggest three small refinements at most, and stop.
   - A few problems: fix only those.
   - Many problems, or a new page: go through all the layers below.
5. **Show the list and wait** for the user's answer before editing. Skip the wait only if they already asked for the fixes.
6. **Fix by layer**, finishing each across the whole page before the next.
7. **Check** with the list at the end, then report what changed and what needs the user.

## Layers, in order

1. **Spacing.** Tailwind steps, not one-off pixels. Equal things get equal sizes. Less space inside a group than between groups.
2. **Color.** Tokens only. Orange marks the main action or the one thing that matters; navy and grays do the rest.
3. **Words.** Short, true and about ordering food here. Do this before type, because length decides size.
4. **Type.** Titles, dish names and buttons in David Libre, everything else in Geist. Prices use `tabular-nums`.
5. **Layout.** Keep the sections and their order. One main action per view, one secondary at most.
6. **Details.** Corners, icons, hover, keyboard focus, and the empty, loading and error states.
7. **Pictures.** Real dish photos and videos carry the color. Drawings stay faint and behind the content.
8. **Motion.** Only motion that explains something, and none for people who ask for reduced motion.

## Never

- Change the font, palette, button shape or background without being asked. They are shared by every page.
- Invent reviews, ratings, customer counts, awards, a chef, an address, hours, a phone number or social links. Leave the section out and tell the user what is missing.
- Offer something the app cannot do, such as booking a table.
- Remove a feature or change behavior while restyling.
- Generate a paid image or video without showing the prompt and asking first. The user makes them in Gemini, so give them the prompt.
- Track anything in `/images` or `/videos`.

## Code

- Every frontend function is an arrow function.
- Comment only a reason the code cannot show.
- Reuse `components/`, `components/ui/` and `features/home/styles.ts` before writing new classes. If a fix belongs to every page, make it in the shared component or in `index.css`.
- Site text is in English.
- Work on a new branch, in several small commits, and let the user approve the PR. Commits and PRs carry only the user's name.

## Before finishing

- [ ] No sideways scroll at 320, 390, 820, 1100 and 1440 wide
- [ ] The header fits at 320, logged out and logged in
- [ ] Text reaches 4.5:1 contrast, including on buttons and over photos
- [ ] Everything clickable works by keyboard and shows its focus
- [ ] A dish without a photo, a long name, a discount and an empty list still look right
- [ ] Other pages that use a changed shared component still look right
- [ ] Types, tests and build pass, run from the repo root:

```bash
run="docker run --rm -u $(id -u):$(id -g) -v $PWD/frontend:/app -w /app node:26-alpine"
$run npx tsc --noEmit && $run npx vitest run && $run npx vite build --outDir /tmp/build
```

- [ ] Swap test: with another restaurant's name on it, would the page still fit just as well? If so, use more of this menu: its dishes, ingredients and videos

---

Adapted from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Rewritten and changed for this project: its general style rules were replaced by this restaurant's design, and the scanner is new.
