# The design

An illustrated cookbook on white paper: bold serif titles, navy ink, one orange, engraved herbs in the margins, and real food as the only rich color.

The values live in `frontend/src/index.css`. If this file and the code disagree, the code is right; update this file.

## Color

| Use | Class | Value |
| --- | --- | --- |
| Page and cards | `bg-background`, `bg-card` | `#ffffff` |
| Alternate landing sections | `bg-section` | `#f3f4f4` |
| Titles, text, price bubbles, dark buttons | `foreground` | `#101a24` |
| Secondary text | `text-muted-foreground` | `#59636e` |
| Main action, checks, focus ring | `primary` | `#c94f10` |
| Decoration only | `brand` | `#ea6c26` |
| Lines and rings | `border` | `#dfe3e6` |
| Field borders | `border-input` | `#a3acb5` |

White text goes on `primary`, never on `brand`, which is too light for it.

## Type

- `font-heading`, David Libre, only in 500 and 700: titles, dish names, buttons, navigation.
- `font-sans`, Geist: body text, labels, numbers, tables.
- `h1` to `h3` are already bold David Libre. Landing section titles use `title` from `features/home/styles.ts`.
- Sentence case. Prices go through `Price` or `formatCents`.

## Shape

- Buttons have uneven corners, set once in `components/ui/button.tsx`. Do not make them pills or set the radius again.
- Large landing cards and photos repeat the idea: two big opposite corners, two small ones.
- Dish photos are circles on the landing page and rectangles on the menu.
- Fields, tables and dialogs use the normal `rounded-lg` and `rounded-xl`. Tools stay plain.

## Decoration

- `Background` draws the rings on every page and the herbs in the margins of inner pages on wide screens.
- `Drawing` places basil, rosemary, garlic or the pan. They stay faint, behind the content, hidden from screen readers, and never under small text.
- A new drawing must match these: thin single-color engraving lines, a real ingredient or tool.

## Signature

Every dish can be taken apart: the video separates it and labels name each ingredient. When a page needs something special, use this before adding an effect.

## Two kinds of page

- **Landing** may be rich: overlaps, large photos, drawings, generous space.
- **Menu, cart, orders, login and admin** are for getting something done: compact, aligned and quiet. No landing effects there.

## Choices that must stay

These come from the design the user picked. Do not report them as problems:

- bold serif titles
- the orange gradient disc behind the dish video
- the hero title and the small uppercase text in a circle, both from that design
- soft navy shadows under large buttons, photos and cut-out dishes
- centered titles in the dishes and steps sections
